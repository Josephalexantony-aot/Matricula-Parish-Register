using System.Globalization;
using System.Reflection;
using Microsoft.EntityFrameworkCore;
using ParishNext.Api.Data;
using ParishNext.Api.Modules;

namespace ParishNext.Api.Endpoints;

/// <summary>
/// "Parish Today" / calendar: generated per request (the legacy app needed a stored row per day).
/// Per day: birthdays, wedding anniversaries, death / ordination / profession anniversaries from any register
/// module that has such a date, and dated records of the event-type modules.
/// </summary>
public static class CalendarEndpoints
{
    public record CalendarItem(string Kind, string Title, string? Subtitle, int? Years, string Module, Guid Id, string Link);
    public record CalendarDay(DateOnly Date, List<CalendarItem> Items);

    /// <summary>Dated records shown on their own day: module key → date property.</summary>
    private static readonly (string Module, string Property)[] EventSources =
    [
        ("parishEvents", nameof(ParishEvent.StartDate)),
        ("churchEvents", nameof(ChurchEvent.EventDate)),
        ("poduyogam", nameof(GeneralBodyMeeting.MeetingDate)),
        ("wardMeetings", nameof(WardMeeting.MeetingDate)),
        ("familyEvents", nameof(FamilyEvent.EventDate)),
        ("officialVisits", nameof(OfficialVisit.VisitDate)),
        ("diary", nameof(DiaryEntry.LogDate)),
        ("tasks", nameof(ParishTask.TaskDate)),
    ];

    /// <summary>Anniversaries from any module whose entity has one of these date properties (death register, religious members …).</summary>
    private static readonly (string Kind, string[] Properties)[] AnniversarySources =
    [
        ("death", ["DateOfDeath", "DeathDate"]),
        ("ordination", ["DateOfOrdination", "OrdinationDate"]),
        ("profession", ["DateOfProfession", "ProfessionDate"]),
    ];

    private static readonly string[] KindOrder = ["feast", "event", "birthday", "wedding", "death", "ordination", "profession"];

    public static void MapCalendar(this WebApplication app)
    {
        app.MapGet("/api/calendar", async (ParishDbContext db, ModuleRegistry reg, string? from, string? to) =>
        {
            var today = DateOnly.FromDateTime(DateTime.Today);
            if (!TryDate(from, today, out var start) || !TryDate(to, start.AddDays(7), out var end))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["from"] = ["Dates must be yyyy-MM-dd."] });
            if (end < start) (start, end) = (end, start);
            if (end.DayNumber - start.DayNumber > 366)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["to"] = ["The range can be at most one year."] });

            var days = new SortedDictionary<DateOnly, List<CalendarItem>>();
            for (var d = start; d <= end; d = d.AddDays(1)) days[d] = [];
            void Add(DateOnly d, CalendarItem item) { if (days.TryGetValue(d, out var l)) l.Add(item); }

            // ---- birthdays and wedding anniversaries of active parishioners
            var people = await db.Parishioners.AsNoTracking()
                .Where(p => p.Status == PersonStatus.Active && (p.DateOfBirth != null || p.MarriageDate != null))
                .Select(p => new { p.Id, p.Name, p.SpouseName, p.FamilyId, p.DateOfBirth, p.MarriageDate, House = p.Family != null ? p.Family.Name : null, p.Mobile })
                .ToListAsync();

            foreach (var p in people.Where(p => p.DateOfBirth is not null))
                foreach (var (day, years) in Anniversaries(p.DateOfBirth!.Value, start, end))
                    Add(day, new("birthday", p.Name, Join(p.House, p.Mobile), years, "parishioners", p.Id, $"/parishioners/{p.Id}"));

            // Both spouses are usually parishioners of the same family with the same date: show the couple once.
            foreach (var couple in people.Where(p => p.MarriageDate is not null).GroupBy(p => (p.FamilyId ?? p.Id, p.MarriageDate)))
            {
                var first = couple.First();
                var names = couple.Count() > 1 ? string.Join(" & ", couple.Select(c => c.Name)) : first.SpouseName is null ? first.Name : $"{first.Name} & {first.SpouseName}";
                foreach (var (day, years) in Anniversaries(first.MarriageDate!.Value, start, end))
                    Add(day, new("wedding", names, first.House, years, "parishioners", first.Id, $"/parishioners/{first.Id}"));
            }

            // ---- death / ordination / profession anniversaries from whichever modules carry those dates
            foreach (var def in reg.All.Where(d => d.EntityType != typeof(Parishioner)))
                foreach (var (kind, props) in AnniversarySources)
                {
                    var prop = props.Select(n => def.EntityType.GetProperty(n)).FirstOrDefault(pi => pi?.PropertyType == typeof(DateOnly?));
                    if (prop is null) continue;
                    var rows = await Dates(db, def.EntityType, prop.Name, null, null);
                    var hits = rows.SelectMany(r => Anniversaries(r.Date, start, end).Select(h => (r.Id, h.Day, h.Years))).ToList();
                    if (hits.Count == 0) continue;
                    var titles = await reg.Get(def.Key).TitlesAsync(db, hits.Select(h => h.Id).Distinct());
                    foreach (var (id, day, years) in hits)
                        Add(day, new(kind, titles.GetValueOrDefault(id) ?? def.Singular, def.Title, years, def.Key, id, PathOf(def, id)));
                }

            // ---- ward feast days (day and month, every year)
            var wards = await db.Wards.AsNoTracking().Where(w => w.FeastDay != null && w.FeastDay != "").ToListAsync();
            foreach (var w in wards)
                if (FeastDays.TryParse(w.FeastDay, out var fm, out var fd))
                    for (var y = start.Year; y <= end.Year; y++)
                    {
                        var day = fm == 2 && fd == 29 && !DateTime.IsLeapYear(y) ? new DateOnly(y, 2, 28) : new DateOnly(y, fm, fd);
                        Add(day, new("feast", $"Feast of {w.Name} ward", $"Ward {w.WardNo}", null, "wards", w.Id, $"/m/wards/{w.Id}"));
                    }

            // ---- dated records (events, meetings, visits, diary, tasks)
            foreach (var (key, propName) in EventSources)
            {
                if (!reg.TryGet(key, out var h)) continue;
                var rows = await Dates(db, h.Def.EntityType, propName, start, end);
                if (rows.Count == 0) continue;
                var titles = await h.TitlesAsync(db, rows.Select(r => r.Id));
                foreach (var r in rows)
                    Add(r.Date, new("event", titles.GetValueOrDefault(r.Id) ?? h.Def.Singular, h.Def.Singular, null, key, r.Id, PathOf(h.Def, r.Id)));
            }

            return Results.Ok(new
            {
                from = start,
                to = end,
                days = days.Select(kv => new CalendarDay(kv.Key,
                    kv.Value.OrderBy(i => Array.IndexOf(KindOrder, i.Kind)).ThenBy(i => i.Title, StringComparer.CurrentCultureIgnoreCase).ToList())),
            });
        });
    }

    /// <summary>
    /// Days in [from, to] on which a yearly anniversary of <paramref name="date"/> falls, with the number of years.
    /// Works across year ends; 29 February is kept on 28 February in non-leap years.
    /// </summary>
    public static IEnumerable<(DateOnly Day, int Years)> Anniversaries(DateOnly date, DateOnly from, DateOnly to)
    {
        for (var y = Math.Max(from.Year, date.Year); y <= to.Year; y++)
        {
            var day = date.Month == 2 && date.Day == 29 && !DateTime.IsLeapYear(y) ? new DateOnly(y, 2, 28) : new DateOnly(y, date.Month, date.Day);
            if (day >= from && day <= to) yield return (day, y - date.Year);
        }
    }

    private static string PathOf(ModuleDef def, Guid id) => def.CustomRoute is { } r ? $"{r}/{id}" : $"/m/{def.Key}/{id}";

    private static string? Join(params string?[] parts)
    {
        var s = string.Join(" · ", parts.Where(p => !string.IsNullOrWhiteSpace(p)));
        return s.Length == 0 ? null : s;
    }

    private static bool TryDate(string? s, DateOnly fallback, out DateOnly d)
    {
        if (string.IsNullOrWhiteSpace(s)) { d = fallback; return true; }
        return DateOnly.TryParseExact(s.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out d);
    }

    private static readonly MethodInfo DatesOf = typeof(CalendarEndpoints).GetMethod(nameof(DatesGeneric), BindingFlags.NonPublic | BindingFlags.Static)!;

    /// <summary>(Id, date) of the records of an entity type with the given DateOnly? property set (optionally within a range).</summary>
    private static Task<List<(Guid Id, DateOnly Date)>> Dates(ParishDbContext db, Type entity, string property, DateOnly? from, DateOnly? to) =>
        (Task<List<(Guid Id, DateOnly Date)>>)DatesOf.MakeGenericMethod(entity).Invoke(null, [db, property, from, to])!;

    private static async Task<List<(Guid Id, DateOnly Date)>> DatesGeneric<T>(ParishDbContext db, string property, DateOnly? from, DateOnly? to) where T : Record
    {
        var q = db.Set<T>().AsNoTracking().Where(x => EF.Property<DateOnly?>(x, property) != null);
        if (from is { } f) q = q.Where(x => EF.Property<DateOnly?>(x, property) >= f);
        if (to is { } t) q = q.Where(x => EF.Property<DateOnly?>(x, property) <= t);
        var rows = await q.Select(x => new { x.Id, Date = EF.Property<DateOnly?>(x, property) }).ToListAsync();
        return rows.Select(r => (r.Id, r.Date!.Value)).ToList();
    }
}

using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;

namespace Cdms.Api.Endpoints;

/// <summary>
/// The ward's own page: everything about one ward worked out live from its families and their members — counts, gender
/// and age groups, sacraments recorded, marriages, ration-card category, the largest families, religious vocations, this
/// and last year's baptisms / marriages / deaths, occupations, and the birthdays and anniversaries coming up.
/// Counts follow Reports: "members" are current members (status Active); ages as on Reports.
/// </summary>
public static class WardEndpoints
{
    private static bool Has(DateOnly? d) => d is { Year: >= 1800 };
    private static int? Age(DateOnly? b, DateOnly today)
    {
        if (!Has(b)) return null;
        var a = today.Year - b!.Value.Year;
        return b.Value > today.AddYears(-a) ? a - 1 : a;
    }

    public static void MapWards(this WebApplication app)
    {
        // Every ward with its figures (the Wards list's "Families" counts and the printed ward list), plus families without a
        // ward and the totals. Current families (status Active) and current members (status Active), as on the ward page.
        app.MapGet("/api/wards/summary", async (ParishDbContext db) =>
        {
            var today = DateOnly.FromDateTime(DateTime.Today);
            var wards = await db.Wards.AsNoTracking().OrderBy(w => w.WardNo).Select(w => new { w.Id, w.WardNo, w.Name }).ToListAsync();
            var families = await db.Families.AsNoTracking()
                .Where(f => f.Status == null || f.Status == "" || f.Status == FamilyStatus.Active)
                .Select(f => new { f.Id, f.WardId, f.EconomicCategory }).ToListAsync();
            var famWard = families.ToDictionary(f => f.Id, f => f.WardId);
            var members = await db.Parishioners.AsNoTracking()
                .Where(p => p.Status == PersonStatus.Active && p.FamilyId != null)
                .Select(p => new { p.FamilyId, p.Gender, p.DateOfBirth, p.IsFamilyHead }).ToListAsync();
            var current = members.Where(m => famWard.ContainsKey(m.FamilyId!.Value)).ToList();
            var withHead = current.Where(m => m.IsFamilyHead).Select(m => m.FamilyId!.Value).ToHashSet();

            object Row(Guid? wardId, int? wardNo, string name)
            {
                var fams = families.Where(f => f.WardId == wardId).ToList();
                var ids = fams.Select(f => f.Id).ToHashSet();
                var ms = current.Where(m => ids.Contains(m.FamilyId!.Value)).ToList();
                var ages = ms.Select(m => Age(m.DateOfBirth, today)).ToList();
                return new
                {
                    id = wardId, wardNo, name,
                    families = fams.Count, members = ms.Count,
                    men = ms.Count(m => m.Gender == Gender.Male), women = ms.Count(m => m.Gender == Gender.Female),
                    children = ages.Count(a => a < 13), youth = ages.Count(a => a is >= 13 and < 18),
                    adults = ages.Count(a => a is >= 18 and < 60), seniors = ages.Count(a => a >= 60),
                    apl = fams.Count(f => f.EconomicCategory == "APL"), bpl = fams.Count(f => f.EconomicCategory == "BPL"),
                    withoutHead = fams.Count(f => !withHead.Contains(f.Id)),
                };
            }
            var rows = wards.Select(w => Row(w.Id, w.WardNo, w.Name)).ToList();
            var noWard = families.Any(f => f.WardId == null) ? Row(null, null, "Families without a ward") : null;
            return Results.Ok(new { wards = rows, noWard, totals = new { families = families.Count, members = current.Count } });
        });

        app.MapGet("/api/wards/{id:guid}/dashboard", async (ParishDbContext db, Guid id) =>
        {
            var ward = await db.Wards.AsNoTracking().Where(w => w.Id == id).Select(w => new { w.Id, w.WardNo, w.Name }).FirstOrDefaultAsync();
            if (ward is null) return Results.NotFound();
            var today = DateOnly.FromDateTime(DateTime.Today);

            var families = await db.Families.AsNoTracking().Where(f => f.WardId == id)
                .Select(f => new { f.Id, f.Name, f.FamilyNo, f.HeadPerson, f.Status, f.EconomicCategory }).ToListAsync();
            var famIds = families.Select(f => f.Id).ToList();
            var people = await db.Parishioners.AsNoTracking().Where(p => p.FamilyId != null && famIds.Contains(p.FamilyId.Value))
                .Select(p => new
                {
                    p.Id, p.Name, p.FamilyId, p.Status, p.Gender, p.DateOfBirth, p.BaptismDate, p.HolyCommunionDate, p.ConfirmationDate,
                    p.MarriageDate, p.IsMarried, p.IsDivorced, p.IsFamilyHead, p.Occupation, p.Education,
                }).ToListAsync();
            var current = people.Where(p => p.Status == PersonStatus.Active).ToList();
            var ages = current.Select(p => Age(p.DateOfBirth, today)).ToList();
            var activeFamilies = families.Where(f => f.Status is null or "" or "Active").ToList();
            var famName = families.ToDictionary(f => f.Id, f => f.Name);

            // sacraments recorded, among those they apply to (as in Reports' record completeness)
            static object Cov<T>(List<T> pool, string label, Func<T, bool> applies, Func<T, bool> has)
            {
                var of = pool.Where(applies).ToList();
                return new { label, count = of.Count(has), of = of.Count };
            }
            var sacraments = new[]
            {
                Cov(current, "Baptism", _ => true, p => Has(p.BaptismDate)),
                Cov(current, "First Holy Communion", p => Age(p.DateOfBirth, today) is >= 10, p => Has(p.HolyCommunionDate)),
                Cov(current, "Confirmation", p => Age(p.DateOfBirth, today) is >= 14, p => Has(p.ConfirmationDate)),
                Cov(current, "Marriage date", p => p.IsMarried, p => Has(p.MarriageDate)),
            };

            var memberIds = people.Select(p => p.Id).ToList();
            var religious = await db.Set<ReligiousMember>().AsNoTracking()
                .Where(r => r.ParishionerId != null && memberIds.Contains(r.ParishionerId.Value))
                .Select(r => new { r.Id, r.Name, r.Category, r.Congregation, r.ParishionerId }).ToListAsync();
            var deaths = await db.Set<DeathRecord>().AsNoTracking()
                .Where(d => d.ParishionerId != null && memberIds.Contains(d.ParishionerId.Value) && d.DateOfDeath != null)
                .Select(d => d.DateOfDeath!.Value.Year).ToListAsync();
            int InYear(IEnumerable<DateOnly?> dates, int y) => dates.Count(d => d is { } x && x.Year == y);
            var years = new[] { today.Year, today.Year - 1 };
            var events = years.Select(y => new
            {
                year = y,
                baptisms = InYear(people.Select(p => p.BaptismDate), y),
                marriages = InYear(people.Select(p => p.MarriageDate), y),
                deaths = deaths.Count(x => x == y),
            });

            // the coming 30 days: birthdays and wedding anniversaries of current members
            var upcoming = new List<object>();
            for (var i = 0; i <= 30; i++)
            {
                var day = today.AddDays(i);
                foreach (var p in current)
                {
                    if (Has(p.DateOfBirth) && p.DateOfBirth!.Value.Month == day.Month && p.DateOfBirth.Value.Day == day.Day)
                        upcoming.Add(new { date = day, kind = "birthday", p.Id, p.Name, house = p.FamilyId is Guid f ? famName.GetValueOrDefault(f) : null, years = day.Year - p.DateOfBirth.Value.Year });
                    if (Has(p.MarriageDate) && !p.IsDivorced && p.MarriageDate!.Value.Month == day.Month && p.MarriageDate.Value.Day == day.Day)
                        upcoming.Add(new { date = day, kind = "wedding", p.Id, p.Name, house = p.FamilyId is Guid f2 ? famName.GetValueOrDefault(f2) : null, years = day.Year - p.MarriageDate.Value.Year });
                }
            }

            static object[] Top(IEnumerable<string?> values, int n) => values
                .Where(v => !string.IsNullOrWhiteSpace(v) && v.Any(char.IsLetter)).Select(v => v!.Trim())
                .GroupBy(v => v, StringComparer.OrdinalIgnoreCase)
                .Select(g => new { label = g.First(), count = g.Count() })
                .OrderByDescending(x => x.count).ThenBy(x => x.label).Take(n).ToArray<object>();

            var sizes = current.Where(p => p.FamilyId != null).GroupBy(p => p.FamilyId!.Value).ToDictionary(g => g.Key, g => g.Count());
            var withHead = people.Where(p => p.IsFamilyHead && p.Status == PersonStatus.Active && p.FamilyId != null).Select(p => p.FamilyId!.Value).ToHashSet();

            return Results.Ok(new
            {
                ward,
                families = new
                {
                    total = activeFamilies.Count,
                    allIncludingInactive = families.Count,
                    apl = activeFamilies.Count(f => f.EconomicCategory == "APL"),
                    bpl = activeFamilies.Count(f => f.EconomicCategory == "BPL"),
                    noCategory = activeFamilies.Count(f => string.IsNullOrEmpty(f.EconomicCategory)),
                    withoutHead = activeFamilies.Count(f => !withHead.Contains(f.Id)),
                    averageSize = activeFamilies.Count == 0 ? 0 : Math.Round(current.Count / (double)activeFamilies.Count, 1),
                    largest = activeFamilies.Select(f => new { f.Id, f.Name, f.FamilyNo, f.HeadPerson, members = sizes.GetValueOrDefault(f.Id) })
                        .OrderByDescending(f => f.members).ThenBy(f => f.Name).Take(5),
                },
                members = new
                {
                    current = current.Count,
                    deceased = people.Count(p => p.Status == PersonStatus.Deceased),
                    movedOut = people.Count(p => p.Status is PersonStatus.TransferredOut or PersonStatus.MarriedOut),
                    male = current.Count(p => p.Gender == Gender.Male),
                    female = current.Count(p => p.Gender == Gender.Female),
                    genderUnknown = current.Count(p => p.Gender != Gender.Male && p.Gender != Gender.Female),
                    married = current.Count(p => p.IsMarried),
                    divorced = current.Count(p => p.IsDivorced),
                },
                ageGroups = new object[]
                {
                    new { label = "Children (under 13)", count = ages.Count(a => a < 13) },
                    new { label = "Youth (13-17)", count = ages.Count(a => a is >= 13 and < 18) },
                    new { label = "Adults (18-59)", count = ages.Count(a => a is >= 18 and < 60) },
                    new { label = "Seniors (60+)", count = ages.Count(a => a >= 60) },
                    new { label = "Age not recorded", count = ages.Count(a => a is null) },
                },
                sacraments,
                events,
                religious,
                occupations = Top(current.Select(p => p.Occupation), 6),
                education = Top(current.Select(p => p.Education), 6),
                upcoming = upcoming.Take(40),
            });
        });
    }
}

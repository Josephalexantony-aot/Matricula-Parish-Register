using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;
using Cdms.Api.Modules;

namespace Cdms.Api.Endpoints;

/// <summary>
/// Needs attention → Missing dates: for every date that belongs to a person, the members it is missing for — taking what is
/// already known into account (a confirmation recorded means the baptism happened; a married member needs a marriage
/// date; a deceased member's other dates are checked too). Current and deceased members (not those who moved out).
/// Worked out live, so a date filled in disappears from the list at once.
/// </summary>
public static class MissingDatesEndpoints
{
    private const int CommunionAge = 10, ConfirmationAge = 14;
    private static bool Has(DateOnly? d) => d is { Year: >= 1800 };
    private static int? Age(DateOnly? dob, DateOnly today) =>
        Has(dob) ? today.Year - dob!.Value.Year - (today < dob.Value.AddYears(today.Year - dob.Value.Year) ? 1 : 0) : null;

    private sealed record Kind(string Key, string Title, string Why, string? Field);
    private static readonly Kind[] Kinds =
    [
        new("dob", "Date of birth missing", "Needed for ages, birthdays and most certificates.", "dateOfBirth"),
        new("baptism", "Baptism date missing", "Those who already have a later sacrament recorded are listed first — their baptism certainly took place.", "baptismDate"),
        new("communion", "First Holy Communion date missing", $"Members aged {CommunionAge} and over, or already confirmed or married.", "holyCommunionDate"),
        new("confirmation", "Confirmation date missing", $"Members aged {ConfirmationAge} and over, or married.", "confirmationDate"),
        new("marriage", "Marriage date missing", "Marked married or divorced, or a spouse's name is recorded, but no marriage date.", "marriageDate"),
        new("death", "Date of death missing", "Marked deceased, but there is no Death Register entry with a date.", null),
        new("deceasedOther", "Deceased: other dates missing", "Deceased members, checked for every date that applies to them.", null),
        new("ordination", "Ordination / profession date missing", "Religious members (priests, sisters, brothers) without either date.", "ordinationDate"),
    ];

    private sealed record M(Guid Id, string Name, Guid? FamilyId, string Status, DateOnly? DateOfBirth, DateOnly? BaptismDate,
        DateOnly? HolyCommunionDate, DateOnly? ConfirmationDate, DateOnly? MarriageDate, DateOnly? OrdinationDate,
        bool IsMarried, bool IsDivorced, string? SpouseName);

    /// <summary>Why a member is in a kind (null = not in it), plus a sort rank (lower first).</summary>
    private static (string? Reason, int Rank) Check(string kind, M m, DateOnly today, bool hasDeathDate, bool religious)
    {
        var age = Age(m.DateOfBirth, today);
        var married = m.IsMarried || m.IsDivorced || !string.IsNullOrWhiteSpace(m.SpouseName) || Has(m.MarriageDate);
        string Later()
        {
            var l = new List<string>();
            if (Has(m.HolyCommunionDate)) l.Add("Holy Communion");
            if (Has(m.ConfirmationDate)) l.Add("confirmation");
            if (Has(m.MarriageDate)) l.Add("marriage");
            return l.Count == 0 ? "" : $"has {string.Join(", ", l)} recorded";
        }
        switch (kind)
        {
            case "dob": return Has(m.DateOfBirth) ? (null, 0) : ("no date of birth", 0);
            case "baptism":
                if (Has(m.BaptismDate)) return (null, 0);
                var later = Later();
                return later != "" ? (later, 0) : ("no baptism date", 1);
            case "communion":
                if (Has(m.HolyCommunionDate)) return (null, 0);
                if (Has(m.ConfirmationDate) || Has(m.MarriageDate)) return ($"has {(Has(m.ConfirmationDate) ? "confirmation" : "marriage")} recorded", 0);
                return age is >= CommunionAge ? ($"aged {age}", 1) : (null, 0);
            case "confirmation":
                if (Has(m.ConfirmationDate)) return (null, 0);
                if (married) return ("married", 0);
                return age is >= ConfirmationAge ? ($"aged {age}", 1) : (null, 0);
            case "marriage":
                if (Has(m.MarriageDate) || !married) return (null, 0);
                return (m.IsDivorced ? "marked divorced" : m.IsMarried ? "marked married" : $"spouse: {m.SpouseName}", 0);
            case "death":
                return m.Status == PersonStatus.Deceased && !hasDeathDate ? ("marked deceased", 0) : (null, 0);
            case "deceasedOther":
                if (m.Status != PersonStatus.Deceased) return (null, 0);
                var miss = new List<string>();
                if (!Has(m.DateOfBirth)) miss.Add("date of birth");
                if (!Has(m.BaptismDate)) miss.Add("baptism");
                if (!Has(m.HolyCommunionDate) && (age is null or >= CommunionAge)) miss.Add("Holy Communion");
                if (!Has(m.ConfirmationDate) && (age is null or >= ConfirmationAge || married)) miss.Add("confirmation");
                if (!Has(m.MarriageDate) && married) miss.Add("marriage");
                if (!hasDeathDate) miss.Add("death");
                return miss.Count == 0 ? (null, 0) : ($"missing: {string.Join(", ", miss)}", -miss.Count);
            case "ordination":
                return religious && !Has(m.OrdinationDate) ? ("religious member", 0) : (null, 0);
        }
        return (null, 0);
    }

    public static void MapMissingDates(this WebApplication app)
    {
        // Loads what every check needs (one pass), returns a function giving the members of a kind.
        static async Task<(List<M> Members, HashSet<Guid> WithDeathDate, HashSet<Guid> Religious, Dictionary<Guid, (string Name, int? WardNo)> Families, Dictionary<Guid, Guid> DeathIds)> Load(ParishDbContext db)
        {
            var members = await db.Parishioners.AsNoTracking()
                .Where(p => p.Status != PersonStatus.TransferredOut && p.Status != PersonStatus.MarriedOut)
                .Select(p => new M(p.Id, p.Name, p.FamilyId, p.Status, p.DateOfBirth, p.BaptismDate, p.HolyCommunionDate, p.ConfirmationDate,
                    p.MarriageDate, p.OrdinationDate, p.IsMarried, p.IsDivorced, p.SpouseName)).ToListAsync();
            var deaths = await db.Set<DeathRecord>().AsNoTracking().Where(d => d.ParishionerId != null)
                .Select(d => new { Pid = d.ParishionerId!.Value, d.Id, d.DateOfDeath }).ToListAsync();
            var withDeath = deaths.Where(d => Has(d.DateOfDeath)).Select(d => d.Pid).ToHashSet();
            var deathIds = deaths.GroupBy(d => d.Pid).ToDictionary(g => g.Key, g => g.First().Id);
            var religious = (await db.Set<ReligiousMember>().AsNoTracking()
                .Where(r => r.ParishionerId != null && r.OrdinationDate == null && r.ProfessionDate == null)
                .Select(r => r.ParishionerId!.Value).ToListAsync()).ToHashSet();
            var families = await db.Families.AsNoTracking().Select(f => new { f.Id, f.Name, WardNo = f.Ward == null ? (int?)null : f.Ward.WardNo })
                .ToDictionaryAsync(f => f.Id, f => (f.Name, f.WardNo));
            return (members, withDeath, religious, families, deathIds);
        }

        app.MapGet("/api/attention/dates", async (ParishDbContext db) =>
        {
            var today = DateOnly.FromDateTime(DateTime.Today);
            var (members, withDeath, religious, _, _) = await Load(db);
            var tiles = Kinds.Select(k => new
            {
                k.Key, k.Title, k.Why,
                count = members.Count(m => Check(k.Key, m, today, withDeath.Contains(m.Id), religious.Contains(m.Id)).Reason is not null),
            });
            return Results.Ok(new { tiles, members = members.Count });
        });

        app.MapGet("/api/attention/dates/{kind}", async (ParishDbContext db, string kind, string? q, int page = 1, int pageSize = 30) =>
        {
            var k = Kinds.FirstOrDefault(x => x.Key == kind);
            if (k is null) return Results.NotFound();
            var today = DateOnly.FromDateTime(DateTime.Today);
            var (members, withDeath, religious, families, deathIds) = await Load(db);
            var rows = members
                .Select(m => (m, c: Check(kind, m, today, withDeath.Contains(m.Id), religious.Contains(m.Id))))
                .Where(x => x.c.Reason is not null)
                .Select(x => (x.m, x.c, fam: x.m.FamilyId is Guid f && families.TryGetValue(f, out var fi) ? fi : (Name: (string?)null, WardNo: (int?)null)))
                .ToList();
            foreach (var w in SearchText.Tokens(q))
            {
                var t = w.ToLowerInvariant();
                rows = rows.Where(r => r.m.Name.ToLowerInvariant().Contains(t) || (r.fam.Name ?? "").ToLowerInvariant().Contains(t)).ToList();
            }
            rows = rows.OrderBy(r => r.c.Rank).ThenBy(r => r.fam.WardNo ?? int.MaxValue).ThenBy(r => r.fam.Name).ThenBy(r => r.m.Name).ToList();
            var size = Paging.Size(pageSize);
            var items = rows.Skip(Paging.Skip(page, size)).Take(size).Select(r => new
            {
                r.m.Id, r.m.Name, r.m.FamilyId, familyName = r.fam.Name, wardNo = r.fam.WardNo, r.m.Status,
                age = Age(r.m.DateOfBirth, today), r.m.DateOfBirth, r.m.BaptismDate, r.m.HolyCommunionDate, r.m.ConfirmationDate, r.m.MarriageDate,
                reason = r.c.Reason, field = k.Field, deathRecordId = deathIds.TryGetValue(r.m.Id, out var did) ? did : (Guid?)null,
            }).ToList();
            return Results.Ok(new { kind = new { k.Key, k.Title, k.Why, k.Field }, total = rows.Count, page, pageSize = size, items });
        });
    }
}

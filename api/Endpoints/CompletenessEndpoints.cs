using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;

namespace Cdms.Api.Endpoints;

/// <summary>
/// "How complete is the parish's record?" A small, fixed set of important fields is checked for every current member, every current
/// family and the parish profile. A field only counts where it applies (a Holy Communion date is expected only from age 10, a marriage
/// date only for married members), so 100% really means nothing important is missing. Read-only; the numbers are always live.
/// </summary>
public static class CompletenessEndpoints
{
    public const int CommunionAge = 10;
    public const int ConfirmationAge = 14;

    private sealed class Counter(string key, string label, string rule)
    {
        public int Filled, Applicable;
        public object ToJson() => new { key, label, rule, filled = Filled, applicable = Applicable, missing = Applicable - Filled, percent = Applicable == 0 ? 100.0 : Math.Round(100.0 * Filled / Applicable, 1) };
        public void Add(bool applies, bool has) { if (!applies) return; Applicable++; if (has) Filled++; }
    }

    private static bool Has(string? s) => !string.IsNullOrWhiteSpace(s);
    /// <summary>A real date: old placeholder dates (before 1800) count as missing, as on the certificates.</summary>
    private static bool Has(DateOnly? d) => d is { Year: >= 1800 };

    private static (object Json, double Percent) Section(string key, string label, string note, params Counter[] fields)
    {
        int filled = fields.Sum(f => f.Filled), total = fields.Sum(f => f.Applicable);
        var pct = total == 0 ? 100.0 : Math.Round(100.0 * filled / total, 1);
        return (new { key, label, note, filled, applicable = total, missing = total - filled, percent = pct, fields = fields.Select(f => f.ToJson()).ToList() }, pct);
    }

    public static void MapCompleteness(this WebApplication app)
    {
        app.MapGroup("/api").MapGet("/completeness", async (ParishDbContext db) =>
        {
            var today = DateOnly.FromDateTime(DateTime.Today);

            // ---- members (current members only)
            var gender = new Counter("gender", "Gender", "every member");
            var dob = new Counter("dob", "Date of birth", "every member");
            var father = new Counter("father", "Father's name", "every member");
            var mother = new Counter("mother", "Mother's name", "every member");
            var family = new Counter("family", "Belongs to a family", "every member");
            var baptism = new Counter("baptism", "Baptism date", "every member");
            var communion = new Counter("communion", $"Holy Communion date", $"members aged {CommunionAge} and over");
            var confirmation = new Counter("confirmation", "Confirmation date", $"members aged {ConfirmationAge} and over");
            var marriage = new Counter("marriage", "Marriage date", "married members");
            foreach (var m in await db.Parishioners.AsNoTracking().Where(p => p.Status == PersonStatus.Active)
                .Select(p => new { p.Gender, p.DateOfBirth, p.FatherName, p.MotherName, p.FamilyId, p.BaptismDate, p.HolyCommunionDate, p.ConfirmationDate, p.MarriageDate, p.IsMarried }).ToListAsync())
            {
                int? age = Has(m.DateOfBirth) ? today.Year - m.DateOfBirth!.Value.Year - (today < m.DateOfBirth.Value.AddYears(today.Year - m.DateOfBirth.Value.Year) ? 1 : 0) : null;
                gender.Add(true, Has(m.Gender)); dob.Add(true, Has(m.DateOfBirth)); father.Add(true, Has(m.FatherName)); mother.Add(true, Has(m.MotherName));
                family.Add(true, m.FamilyId != null); baptism.Add(true, Has(m.BaptismDate));
                // with no birth date the age is unknown: those two are not asked again (the missing birth date already counts)
                communion.Add(age is >= CommunionAge, Has(m.HolyCommunionDate));
                confirmation.Add(age is >= ConfirmationAge, Has(m.ConfirmationDate));
                marriage.Add(m.IsMarried, Has(m.MarriageDate));
            }

            // ---- families (current families only)
            var ward = new Counter("ward", "Ward", "every family");
            var head = new Counter("head", "Head of family marked", "every family");
            // Place is no longer on the family form (23 Dec 2026), so it is not counted.
            var address = new Counter("address", "Address", "every family");
            var phone = new Counter("phone", "Phone number", "every family");
            var famNo = new Counter("familyNo", "Family number", "every family");
            // "Head" means a current member is marked as head of family (what keeps the head's name and certificates right),
            // not just the typed head's name on the family — 24 families had the name but nobody marked.
            var headed = (await db.Parishioners.AsNoTracking().Where(p => p.Status == PersonStatus.Active && p.IsFamilyHead && p.FamilyId != null)
                .Select(p => p.FamilyId!.Value).Distinct().ToListAsync()).ToHashSet();
            foreach (var f in await db.Families.AsNoTracking().Where(f => f.Status == FamilyStatus.Active)
                .Select(f => new { f.Id, f.WardId, f.Address, f.Phone, f.FamilyNo }).ToListAsync())
            {
                ward.Add(true, f.WardId != null); head.Add(true, headed.Contains(f.Id));
                address.Add(true, Has(f.Address)); phone.Add(true, Has(f.Phone)); famNo.Add(true, f.FamilyNo != null);
            }

            // ---- the parish profile (Parish settings)
            var s = await db.Settings.AsNoTracking().FirstOrDefaultAsync();
            var profile = new[]
            {
                new Counter("parishName", "Parish name", "once"), new Counter("churchName", "Church name", "once"), new Counter("pplace", "Place", "once"),
                new Counter("forane", "Forane", "once"), new Counter("diocese", "Diocese", "once"), new Counter("rite", "Rite", "once"),
                new Counter("pphone", "Parish phone", "once"), new Counter("vicar", "Vicar's name", "once"),
            };
            if (s is not null)
            {
                profile[0].Add(true, Has(s.ParishName)); profile[1].Add(true, Has(s.ChurchName)); profile[2].Add(true, Has(s.Place)); profile[3].Add(true, Has(s.Forane));
                profile[4].Add(true, Has(s.Diocese)); profile[5].Add(true, Has(s.Rite)); profile[6].Add(true, Has(s.Phone)); profile[7].Add(true, Has(s.VicarName));
            }
            else foreach (var c in profile) c.Add(true, false);

            var sections = new[]
            {
                Section("members", "Members", "Current members", gender, dob, father, mother, family, baptism, communion, confirmation, marriage),
                Section("families", "Families", "Current families", ward, head, address, phone, famNo),
                Section("parish", "Parish profile", "Set once in Parish settings", profile),
            };
            // The overall score gives each of the three areas the same weight, so 2,000 members do not drown out the parish profile.
            var overall = Math.Round(sections.Average(x => x.Percent), 1);
            return new { percent = overall, sections = sections.Select(x => x.Json).ToList(), asOf = DateTime.Now };
        });
    }
}

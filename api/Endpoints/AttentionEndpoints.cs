using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;

namespace Cdms.Api.Endpoints;

/// <summary>
/// "Needs attention": things in the parish's own records that the vicar can put right — repeated names, dates to be added,
/// dates in the wrong order, families without a head or a ward, and so on. Worked out afresh from the live data every time,
/// so it works the same in every parish and an issue disappears as soon as it is fixed. Each item carries the link that opens
/// the place to fix it (the member's or family's edit form, which returns here after saving).
/// </summary>
public static class AttentionEndpoints
{
    private const int MaxItems = 300;
    private const string Back = "returnTo=%2Fattention";

    public record Item(string Title, string? Detail, string Link);

    private sealed class Group(string key, string title, string why, string area, int priority)
    {
        public readonly List<Item> Items = [];
        public int Count;
        public string Key => key;
        public void Add(Item i) { Count++; Items.Add(i); }
        /// <summary>At most <paramref name="max"/> items (the page lists the first 300; a printout asks for all of one kind).</summary>
        public object Json(int max) { var items = Items.Take(max).ToList(); return new { key, title, why, area, priority, count = Count, items, more = Count - items.Count }; }
    }

    private static bool Has(string? s) => !string.IsNullOrWhiteSpace(s);
    /// <summary>A real date: old placeholder dates (before 1800) count as missing, as on the certificates.</summary>
    private static bool Has(DateOnly? d) => d is { Year: >= 1800 };
    private static string Norm(string s) => string.Join(' ', s.ToLowerInvariant().Split(' ', StringSplitOptions.RemoveEmptyEntries));
    private static int? Age(DateOnly? dob, DateOnly today) =>
        Has(dob) ? today.Year - dob!.Value.Year - (today < dob.Value.AddYears(today.Year - dob.Value.Year) ? 1 : 0) : null;

    public static void MapAttention(this WebApplication app)
    {
        // ?group=<key>&all=true: every item of one kind (for printing it)
        app.MapGet("/api/attention", async (ParishDbContext db, bool summary = false, string? group = null, bool all = false) =>
        {
            var today = DateOnly.FromDateTime(DateTime.Today);
            var editMember = (Guid id) => $"/m/parishioners/{id}/edit?{Back}";
            var editFamily = (Guid id) => $"/m/families/{id}/edit?{Back}";

            var families = await db.Families.AsNoTracking()
                .Select(f => new { f.Id, f.Name, f.FamilyNo, f.WardId, f.Status }).ToListAsync();
            var famName = families.ToDictionary(f => f.Id, f => f.FamilyNo is int no ? $"{f.Name} (No. {no})" : f.Name);
            string Fam(Guid? id) => id is Guid g && famName.TryGetValue(g, out var n) ? n : "no family";

            var people = await db.Parishioners.AsNoTracking().Where(p => p.Status == PersonStatus.Active)
                .Select(p => new
                {
                    p.Id, p.Name, p.FamilyId, p.Gender, p.DateOfBirth, p.FatherName, p.MotherName, p.IsFamilyHead, p.IsMarried,
                    p.BaptismDate, p.HolyCommunionDate, p.ConfirmationDate, p.MarriageDate,
                }).ToListAsync();

            // ---------------------------------------------------------------- repeated names
            var sameFamily = new Group("sameNameFamily", "Same name twice in a family", "Usually one person entered twice. Open the family, check both and delete the extra entry (or correct the name).", "Repeated names", 1);
            foreach (var g in people.Where(p => p.FamilyId != null && Has(p.Name)).GroupBy(p => (p.FamilyId, Norm(p.Name))).Where(g => g.Count() > 1))
                sameFamily.Add(new($"{g.First().Name} ×{g.Count()}", Fam(g.Key.FamilyId), $"/families/{g.Key.FamilyId}"));

            var sameDob = new Group("sameNameDob", "Same name and date of birth in two families", "Probably one person recorded in two families. Keep the entry in the right family and delete the other.", "Repeated names", 1);
            foreach (var g in people.Where(p => Has(p.Name) && Has(p.DateOfBirth)).GroupBy(p => (Norm(p.Name), p.DateOfBirth))
                         .Where(g => g.Select(p => p.FamilyId).Distinct().Count() > 1))
                sameDob.Add(new($"{g.First().Name} · born {g.Key.DateOfBirth:dd-MM-yyyy}", string.Join(" · ", g.Select(p => Fam(p.FamilyId)).Distinct()), $"/parishioners/{g.First().Id}"));

            // ---------------------------------------------------------------- dates to be added
            var noDob = new Group("noDob", "Date of birth missing", "Needed for ages, birthdays and certificates.", "Dates to add", 2);
            var noBaptism = new Group("noBaptism", "Baptism date missing", "Fill it in from the Baptism Register or the family's records.", "Dates to add", 2);
            var noCommunion = new Group("noCommunion", $"Holy Communion date missing (age {CompletenessEndpoints.CommunionAge} and over)", "Members old enough to have received First Holy Communion.", "Dates to add", 3);
            var noConfirmation = new Group("noConfirmation", $"Confirmation date missing (age {CompletenessEndpoints.ConfirmationAge} and over)", "Members old enough to have been confirmed.", "Dates to add", 3);
            var noMarriage = new Group("noMarriageDate", "Marriage date missing (married members)", "Marked as married, but without the date of marriage.", "Dates to add", 3);
            var badDates = new Group("datesOrder", "Dates in the wrong order", "A sacrament dated before the date of birth, or Communion / Confirmation before baptism — usually a typing slip.", "Dates to check", 1);

            // ---------------------------------------------------------------- other member details
            var noGender = new Group("noGender", "Gender missing", "Needed for certificates (son / daughter, groom / bride).", "Member details", 2);
            var noParents = new Group("noParents", "Father's or mother's name missing", "Printed on most certificates.", "Member details", 3);
            var noFamily = new Group("noFamily", "Member not in any family", "Every current member should belong to a family.", "Member details", 1);

            foreach (var p in people.OrderBy(p => p.Name))
            {
                var who = p.Name;
                var where = Fam(p.FamilyId);
                var fix = editMember(p.Id);
                var age = Age(p.DateOfBirth, today);
                if (!Has(p.DateOfBirth)) noDob.Add(new(who, where, fix));
                if (!Has(p.BaptismDate)) noBaptism.Add(new(who, where, fix));
                if (age is >= CompletenessEndpoints.CommunionAge && !Has(p.HolyCommunionDate)) noCommunion.Add(new(who, $"{where} · age {age}", fix));
                if (age is >= CompletenessEndpoints.ConfirmationAge && !Has(p.ConfirmationDate)) noConfirmation.Add(new(who, $"{where} · age {age}", fix));
                if (p.IsMarried && !Has(p.MarriageDate)) noMarriage.Add(new(who, where, fix));
                if (!Has(p.Gender)) noGender.Add(new(who, where, fix));
                if (!Has(p.FatherName) || !Has(p.MotherName)) noParents.Add(new(who, $"{where} · {(!Has(p.FatherName) && !Has(p.MotherName) ? "both" : !Has(p.FatherName) ? "father" : "mother")} missing", fix));
                if (p.FamilyId is null) noFamily.Add(new(who, null, fix));

                var problems = new List<string>();
                if (Has(p.DateOfBirth))
                {
                    var dob = p.DateOfBirth!.Value;
                    if (dob > today) problems.Add("date of birth is in the future");
                    if (Has(p.BaptismDate) && p.BaptismDate < dob) problems.Add("baptism before birth");
                    if (Has(p.HolyCommunionDate) && p.HolyCommunionDate < dob) problems.Add("Communion before birth");
                    if (Has(p.ConfirmationDate) && p.ConfirmationDate < dob) problems.Add("confirmation before birth");
                    if (Has(p.MarriageDate) && p.MarriageDate < dob.AddYears(14)) problems.Add("marriage before age 14");
                }
                if (Has(p.BaptismDate) && Has(p.HolyCommunionDate) && p.HolyCommunionDate < p.BaptismDate) problems.Add("Communion before baptism");
                if (Has(p.BaptismDate) && Has(p.ConfirmationDate) && p.ConfirmationDate < p.BaptismDate) problems.Add("confirmation before baptism");
                if (problems.Count > 0) badDates.Add(new(who, $"{where} · {string.Join(", ", problems)}", fix));
            }

            // Recorded in the Death Register but still listed as a living member.
            var stillLiving = new Group("deathNotMarked", "Death recorded, but still listed as living", "There is a Death Register entry for this member: change the member's status to Deceased.", "Member details", 1);
            var activeIds = people.Select(p => p.Id).ToHashSet();
            foreach (var d in await db.Set<DeathRecord>().AsNoTracking().Where(d => d.ParishionerId != null)
                         .Select(d => new { d.ParishionerId, d.DateOfDeath, d.Title }).ToListAsync())
                if (activeIds.Contains(d.ParishionerId!.Value))
                {
                    var p = people.First(x => x.Id == d.ParishionerId);
                    stillLiving.Add(new(p.Name, $"{Fam(p.FamilyId)}{(Has(d.DateOfDeath) ? $" · died {d.DateOfDeath:dd-MM-yyyy}" : "")}", editMember(p.Id)));
                }

            // ---------------------------------------------------------------- families
            var activeFamilies = families.Where(f => f.Status == FamilyStatus.Active).OrderBy(f => f.FamilyNo ?? int.MaxValue).ThenBy(f => f.Name).ToList();
            var byFamily = people.Where(p => p.FamilyId != null).GroupBy(p => p.FamilyId!.Value).ToDictionary(g => g.Key, g => g.ToList());
            var noHead = new Group("noHead", "No head of family marked", "Open the family, edit the head's member record and tick \"Head of family\" (it also keeps the head's name on certificates right).", "Families", 1);
            var twoHeads = new Group("twoHeads", "More than one head of family", "Only one member should be marked as head.", "Families", 1);
            var noWard = new Group("noWard", "Family without a ward", "Choose the ward on the family's form.", "Families", 2);
            var empty = new Group("emptyFamily", "Family with no current members", "Add the members, or mark the family as transferred if it has left.", "Families", 2);
            foreach (var f in activeFamilies)
            {
                var label = famName[f.Id];
                var members = byFamily.GetValueOrDefault(f.Id) ?? [];
                var heads = members.Count(m => m.IsFamilyHead);
                if (members.Count == 0) empty.Add(new(label, null, $"/families/{f.Id}"));
                else if (heads == 0) noHead.Add(new(label, $"{members.Count} member{(members.Count == 1 ? "" : "s")}", $"/families/{f.Id}"));
                else if (heads > 1) twoHeads.Add(new(label, string.Join(", ", members.Where(m => m.IsFamilyHead).Select(m => m.Name)), $"/families/{f.Id}"));
                if (f.WardId is null) noWard.Add(new(label, null, editFamily(f.Id)));
            }
            var sameNo = new Group("sameFamilyNo", "Same family number used twice", "Each current family should have its own Athmasthithi number.", "Families", 2);
            foreach (var g in activeFamilies.Where(f => f.FamilyNo != null).GroupBy(f => f.FamilyNo).Where(g => g.Count() > 1))
                foreach (var f in g) sameNo.Add(new(famName[f.Id], $"No. {g.Key} is also used by {string.Join(", ", g.Where(x => x.Id != f.Id).Select(x => x.Name))}", editFamily(f.Id)));

            // ---------------------------------------------------------------- the parish
            var parish = new Group("parishDetails", "Parish details missing", "Printed on every certificate.", "Parish", 1);
            var s = await db.Settings.AsNoTracking().FirstOrDefaultAsync();
            foreach (var (label, value) in new[] { ("Church name", s?.ChurchName), ("Parish", s?.Place), ("Diocese", s?.Diocese) })
                if (!Has(value)) parish.Add(new(label, "Parish settings", "/settings"));

            var groups = new[]
            {
                parish, sameFamily, sameDob, badDates, stillLiving, noFamily, noHead, twoHeads,
                noDob, noBaptism, noGender, noWard, empty, sameNo, noCommunion, noConfirmation, noMarriage, noParents,
            }.Where(g => g.Count > 0).ToList();
            var total = groups.Sum(g => g.Count);
            if (summary) return Results.Ok(new { total, groups = groups.Count });
            var max = all ? int.MaxValue : MaxItems;
            return Results.Ok(new { total, groups = groups.Where(g => group is null || g.Key == group).Select(g => g.Json(max)), asOf = DateTime.Now });
        });
    }
}

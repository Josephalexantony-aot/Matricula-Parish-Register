using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;
using Cdms.Api.Modules;

namespace Cdms.Api.Endpoints;

/// <summary>
/// "New member with registers" — the old system's +R form ("New Entry with Registers"), rebuilt as one save.
///
/// The body has the member's own fields under "member", and optional sections "baptism", "confirmation", "communion",
/// "marriage" and "religious" with only the details that belong to that register (registration No., place, minister,
/// godparents, the spouse …). A section is sent only when the user filled something in it. Everything the register shares
/// with the member (names, parents, date of birth, sacrament date, family, house name) is copied from the member, so
/// nothing is typed twice, and every entry is linked to the new member.
///
/// All of it is saved in one database transaction through the registers' own checks: if any part is wrong, nothing is
/// saved and the errors come back keyed "member field" or "section.field" (e.g. "baptism.registrationNo").
/// </summary>
public static class MemberEntryEndpoints
{
    public static void MapMemberEntry(this WebApplication app)
    {
        app.MapPost("/api/members/with-registers", (ParishDbContext db, ModuleRegistry reg, JsonElement body) => SaveAsync(db, reg, body, null));
        // Edit member: the same form; sections of registers the member already has an entry in update that entry.
        app.MapPut("/api/members/{id:guid}/with-registers", (ParishDbContext db, ModuleRegistry reg, Guid id, JsonElement body) => SaveAsync(db, reg, body, id));

        // The member and their register entries, for Edit member (the marriage's other party as "spouse…", as on the form).
        app.MapGet("/api/members/{id:guid}/with-registers", async (ParishDbContext db, ModuleRegistry reg, Guid id) =>
        {
            var member = await reg.Get("parishioners").GetAsync(db, id);
            if (member is null) return Results.NotFound();
            var links = await LinksAsync(db, id);
            var result = new Dictionary<string, object?> { ["member"] = member };
            foreach (var (section, module, entryId, _) in links)
            {
                var entry = await reg.Get(module).GetAsync(db, entryId);
                if (entry is null) continue;
                if (section is "marriage" or "betrothal")
                {
                    var me = links.First(l => l.Section == section).Side ?? "groom";
                    var other = me == "groom" ? "bride" : "groom";
                    foreach (var k in entry.Keys.ToList())
                    {
                        if (k.StartsWith(other)) entry["spouse" + k[other.Length..]] = entry[k];
                        else if (k.StartsWith(me)) entry["self" + k[me.Length..]] = entry[k];
                    }
                }
                result[section] = entry;
            }
            return Results.Ok(result);
        });
    }

    /// <summary>The register entries linked to a member: (section, module, entry id, for a marriage "groom"/"bride").</summary>
    private static async Task<List<(string Section, string Module, Guid Id, string? Side)>> LinksAsync(ParishDbContext db, Guid id)
    {
        var list = new List<(string, string, Guid, string?)>();
        if (await db.BaptismRecords.Where(x => x.ParishionerId == id).OrderByDescending(x => x.DateOfBaptism).Select(x => (Guid?)x.Id).FirstOrDefaultAsync() is Guid b) list.Add(("baptism", "baptisms", b, null));
        if (await db.Set<ConfirmationRecord>().Where(x => x.ParishionerId == id).OrderByDescending(x => x.DateOfConfirmation).Select(x => (Guid?)x.Id).FirstOrDefaultAsync() is Guid c) list.Add(("confirmation", "confirmations", c, null));
        if (await db.Set<HolyCommunionRecord>().Where(x => x.ParishionerId == id).OrderByDescending(x => x.DateOfCommunion).Select(x => (Guid?)x.Id).FirstOrDefaultAsync() is Guid h) list.Add(("communion", "communions", h, null));
        var m = await db.Set<MarriageRecord>().Where(x => x.GroomParishionerId == id || x.BrideParishionerId == id).OrderByDescending(x => x.DateOfMarriage)
            .Select(x => new { x.Id, groom = x.GroomParishionerId == id }).FirstOrDefaultAsync();
        var bt = await db.Set<BetrothalRecord>().Where(x => x.GroomParishionerId == id || x.BrideParishionerId == id).OrderByDescending(x => x.DateOfBetrothal)
            .Select(x => new { x.Id, groom = x.GroomParishionerId == id }).FirstOrDefaultAsync();
        if (bt is not null) list.Add(("betrothal", "betrothals", bt.Id, bt.groom ? "groom" : "bride"));
        if (m is not null) list.Add(("marriage", "marriages", m.Id, m.groom ? "groom" : "bride"));
        if (await db.Set<DeathRecord>().Where(x => x.ParishionerId == id).Select(x => (Guid?)x.Id).FirstOrDefaultAsync() is Guid d) list.Add(("death", "deaths", d, null));
        if (await db.Set<ReligiousMember>().Where(x => x.ParishionerId == id).Select(x => (Guid?)x.Id).FirstOrDefaultAsync() is Guid r) list.Add(("religious", "religiousMembers", r, null));
        return list;
    }

    private static async Task<IResult> SaveAsync(ParishDbContext db, ModuleRegistry reg, JsonElement body, Guid? editId)
    {
        {
            if (!body.TryGetProperty("member", out var memberBody) || memberBody.ValueKind != JsonValueKind.Object)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["name"] = ["The member's details are missing."] });

            await using var tx = await db.Database.BeginTransactionAsync();
            var notes = new List<string>();

            // 1. the member (a change to names, parents or dates also reaches their register entries: MemberSync)
            var (memberId, errors, n1) = await reg.Get("parishioners").SaveAsync(db, editId, memberBody);
            if (editId is not null && memberId is null && errors.Count == 0) return Results.NotFound();
            if (errors.Count > 0) return Results.ValidationProblem(errors);
            notes.AddRange(n1);
            var p = await db.Parishioners.AsNoTracking().FirstAsync(x => x.Id == memberId);
            var family = p.FamilyId is Guid fid ? await db.Families.AsNoTracking().FirstOrDefaultAsync(f => f.Id == fid) : null;
            var settings = await db.Settings.AsNoTracking().FirstOrDefaultAsync();
            var parish = settings is null ? null : settings.ParishName ?? settings.ChurchName;   // the parish (place), as the registers print it
            var diocese = settings?.Diocese;
            var baptismName = string.IsNullOrWhiteSpace(p.BaptismalName) ? p.Name : p.BaptismalName;
            // Edit: the entries this member already has (their sections update them instead of adding new ones)
            var existing = editId is null ? [] : await LinksAsync(db, p.Id);
            Guid? Existing(string section) => existing.Where(e => e.Section == section).Select(e => (Guid?)e.Id).FirstOrDefault();

            // Saves one register section: the user's details plus the fields copied from the member. Errors on a copied
            // field are shown on the member field it came from (e.g. the baptism date), the rest on the section's own field.
            async Task<IResult?> Section(string section, string module, Dictionary<string, object?> copied, Dictionary<string, string>? errorTo = null)
            {
                if (!body.TryGetProperty(section, out var own) || own.ValueKind != JsonValueKind.Object) return null;
                // an existing entry gets only the section's own details (what it shares with the member follows the member)
                var entryId = Existing(section);
                var data = entryId is null ? new Dictionary<string, object?>(copied) : [];
                foreach (var prop in own.EnumerateObject()) data[prop.Name] = prop.Value;
                var (_, errs, n) = await reg.Get(module).SaveAsync(db, entryId, JsonSerializer.SerializeToElement(data));
                if (errs.Count == 0) { notes.AddRange(n); return null; }
                var mapped = errs.ToDictionary(
                    e => errorTo is not null && errorTo.TryGetValue(e.Key, out var memberKey) ? memberKey
                       : own.TryGetProperty(e.Key, out _) ? $"{section}.{e.Key}" : $"{section}._",
                    e => e.Value);
                return Results.ValidationProblem(mapped);
            }

            // 2. Baptism Register
            var r = await Section("baptism", "baptisms", new()
            {
                ["parishionerId"] = p.Id, ["familyId"] = p.FamilyId, ["houseName"] = family?.Name,
                ["baptismName"] = baptismName, ["petName"] = p.Name, ["gender"] = p.Gender,
                ["dateOfBirth"] = p.DateOfBirth, ["fatherName"] = p.FatherName, ["motherName"] = p.MotherName,
                ["parish"] = parish, ["diocese"] = diocese, ["dateOfBaptism"] = p.BaptismDate,
            }, new() { ["dateOfBaptism"] = "baptismDate", ["dateOfBirth"] = "dateOfBirth", ["baptismName"] = "baptismalName" });
            if (r is not null) return r;

            // 3. Confirmation Register (place of birth and of baptism from the member's baptism entry, if there is one)
            var bapPlaces = await db.Set<BaptismRecord>().AsNoTracking().Where(b => b.ParishionerId == p.Id)
                .OrderByDescending(b => b.DateOfBaptism).Select(b => new { b.PlaceOfBirth, b.BaptisedAt }).FirstOrDefaultAsync();
            r = await Section("confirmation", "confirmations", new()
            {
                ["placeOfBirth"] = bapPlaces?.PlaceOfBirth, ["placeOfBaptism"] = bapPlaces?.BaptisedAt,
                ["parishionerId"] = p.Id, ["familyId"] = p.FamilyId, ["houseName"] = family?.Name,
                ["baptismName"] = baptismName, ["civilName"] = p.Name, ["gender"] = p.Gender,
                ["fatherName"] = p.FatherName, ["motherName"] = p.MotherName, ["parish"] = parish, ["diocese"] = diocese,
                ["dateOfBirth"] = p.DateOfBirth, ["dateOfBaptism"] = p.BaptismDate, ["dateOfConfirmation"] = p.ConfirmationDate,
            }, new() { ["dateOfConfirmation"] = "confirmationDate", ["dateOfBaptism"] = "baptismDate", ["dateOfBirth"] = "dateOfBirth" });
            if (r is not null) return r;

            // 4. Holy Communion Register
            r = await Section("communion", "communions", new()
            {
                ["parishionerId"] = p.Id, ["familyId"] = p.FamilyId, ["houseName"] = family?.Name,
                ["baptismName"] = baptismName, ["civilName"] = p.Name, ["gender"] = p.Gender,
                ["fatherName"] = p.FatherName, ["motherName"] = p.MotherName, ["parish"] = parish, ["diocese"] = diocese,
                ["dateOfBirth"] = p.DateOfBirth, ["dateOfBaptism"] = p.BaptismDate, ["dateOfCommunion"] = p.HolyCommunionDate,
                ["dateOfConfirmation"] = p.ConfirmationDate,
            }, new() { ["dateOfCommunion"] = "holyCommunionDate", ["dateOfBaptism"] = "baptismDate", ["dateOfBirth"] = "dateOfBirth" });
            if (r is not null) return r;

            // 5. Betrothal and Marriage Registers: the member is the groom or the bride (by gender, or as in the existing entry);
            // the section sends the other party as "spouse…" and the member's own extra details as "self…" (e.g. selfParish).
            async Task<IResult?> Couple(string section, string module, bool marriage)
            {
                if (!body.TryGetProperty(section, out var own) || own.ValueKind != JsonValueKind.Object) return null;
                var entryId = Existing(section);
                var me = existing.FirstOrDefault(e => e.Section == section).Side ?? (p.Gender == "F" ? "bride" : "groom");
                var other = me == "groom" ? "bride" : "groom";
                var copied = new Dictionary<string, object?>
                {
                    [$"{me}ParishionerId"] = p.Id, [$"{me}FamilyId"] = p.FamilyId, [$"{me}HouseName"] = family?.Name,
                    [$"{me}BaptismName"] = baptismName, [$"{me}CivilName"] = p.Name,
                    [$"{me}FatherName"] = p.FatherName, [$"{me}MotherName"] = p.MotherName,
                    [$"{me}Parish"] = parish, [$"{me}Diocese"] = diocese,
                    [$"{me}DateOfBirth"] = p.DateOfBirth, [$"{me}DateOfBaptism"] = p.BaptismDate, [$"{me}DateOfConfirmation"] = p.ConfirmationDate,
                    [$"{me}DateOfCommunion"] = p.HolyCommunionDate,
                };
                if (marriage) { copied[$"{other}CivilName"] = p.SpouseName; copied["dateOfMarriage"] = p.MarriageDate; }
                // an existing entry gets only the section's own details (what it shares with the member follows the member)
                var data = entryId is null ? new Dictionary<string, object?>(copied) : [];
                foreach (var prop in own.EnumerateObject())
                    data[prop.Name.StartsWith("spouse") ? other + prop.Name["spouse".Length..]
                        : prop.Name.StartsWith("self") ? me + prop.Name["self".Length..] : prop.Name] = prop.Value;
                var (_, errs, n) = await reg.Get(module).SaveAsync(db, entryId, JsonSerializer.SerializeToElement(data));
                if (errs.Count == 0) { notes.AddRange(n); return null; }
                var toMember = new Dictionary<string, string> { [$"{me}DateOfBirth"] = "dateOfBirth", [$"{me}DateOfBaptism"] = "baptismDate", [$"{me}DateOfConfirmation"] = "confirmationDate" };
                if (marriage) toMember["dateOfMarriage"] = "marriageDate";
                return Results.ValidationProblem(errs.ToDictionary(
                    e => toMember.TryGetValue(e.Key, out var mk) ? mk
                       : e.Key.StartsWith(other) ? $"{section}.spouse" + e.Key[other.Length..]
                       : e.Key.StartsWith(me) ? $"{section}.self" + e.Key[me.Length..]
                       : own.TryGetProperty(e.Key, out _) ? $"{section}.{e.Key}" : $"{section}._",
                    e => e.Value));
            }
            r = await Couple("betrothal", "betrothals", marriage: false);
            if (r is not null) return r;
            r = await Couple("marriage", "marriages", marriage: true);
            if (r is not null) return r;

            // 5b. Death Register (marks the member as deceased)
            r = await Section("death", "deaths", new()
            {
                ["parishionerId"] = p.Id, ["familyId"] = p.FamilyId, ["houseName"] = family?.Name,
                ["baptismName"] = baptismName, ["civilName"] = p.Name, ["gender"] = p.Gender,
                ["fatherName"] = p.FatherName, ["motherName"] = p.MotherName, ["spouseName"] = p.SpouseName,
                ["parish"] = parish, ["diocese"] = diocese, ["dateOfBirth"] = p.DateOfBirth, ["dateOfBaptism"] = p.BaptismDate,
                ["dateOfConfirmation"] = p.ConfirmationDate, ["dateOfCommunion"] = p.HolyCommunionDate,
            }, new() { ["dateOfBirth"] = "dateOfBirth", ["dateOfBaptism"] = "baptismDate" });
            if (r is not null) return r;

            // 6. Religious members (priest, sister, brother)
            r = await Section("religious", "religiousMembers", new()
            {
                ["parishionerId"] = p.Id, ["name"] = p.Name, ["phone"] = p.Mobile ?? p.Phone,
                ["entryDate"] = DateOnly.FromDateTime(DateTime.Today),
            });
            if (r is not null) return r;
            // …and the member's own "date of ordination / profession" from it, if empty.
            if (p.OrdinationDate is null && body.TryGetProperty("religious", out var rel) && rel.ValueKind == JsonValueKind.Object)
            {
                DateOnly? d = null;
                foreach (var k in new[] { "ordinationDate", "professionDate" })
                    if (d is null && rel.TryGetProperty(k, out var v) && v.ValueKind == JsonValueKind.String && DateOnly.TryParse(v.GetString(), out var dd)) d = dd;
                if (d is not null)
                {
                    var tracked = await db.Parishioners.FirstAsync(x => x.Id == p.Id);
                    tracked.OrdinationDate = d;
                    await db.SaveChangesAsync();
                }
            }

            await tx.CommitAsync();
            return editId is null
                ? Results.Created($"/api/m/parishioners/{memberId}", new { id = memberId, notes = notes.Distinct().ToList() })
                : Results.Ok(new { id = memberId, notes = notes.Distinct().ToList() });
        }
    }
}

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
        app.MapPost("/api/members/with-registers", async (ParishDbContext db, ModuleRegistry reg, JsonElement body) =>
        {
            if (!body.TryGetProperty("member", out var memberBody) || memberBody.ValueKind != JsonValueKind.Object)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["name"] = ["The member's details are missing."] });

            await using var tx = await db.Database.BeginTransactionAsync();
            var notes = new List<string>();

            // 1. the member
            var (memberId, errors, n1) = await reg.Get("parishioners").SaveAsync(db, null, memberBody);
            if (errors.Count > 0) return Results.ValidationProblem(errors);
            notes.AddRange(n1);
            var p = await db.Parishioners.AsNoTracking().FirstAsync(x => x.Id == memberId);
            var family = p.FamilyId is Guid fid ? await db.Families.AsNoTracking().FirstOrDefaultAsync(f => f.Id == fid) : null;
            var settings = await db.Settings.AsNoTracking().FirstOrDefaultAsync();
            var parish = settings is null ? null : settings.ChurchName ?? settings.ParishName;
            var diocese = settings?.Diocese;
            var baptismName = string.IsNullOrWhiteSpace(p.BaptismalName) ? p.Name : p.BaptismalName;

            // Saves one register section: the user's details plus the fields copied from the member. Errors on a copied
            // field are shown on the member field it came from (e.g. the baptism date), the rest on the section's own field.
            async Task<IResult?> Section(string section, string module, Dictionary<string, object?> copied, Dictionary<string, string>? errorTo = null)
            {
                if (!body.TryGetProperty(section, out var own) || own.ValueKind != JsonValueKind.Object) return null;
                var data = new Dictionary<string, object?>(copied);
                foreach (var prop in own.EnumerateObject()) data[prop.Name] = prop.Value;
                var (_, errs, n) = await reg.Get(module).SaveAsync(db, null, JsonSerializer.SerializeToElement(data));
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

            // 3. Confirmation Register
            r = await Section("confirmation", "confirmations", new()
            {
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
                ["dateOfBaptism"] = p.BaptismDate, ["dateOfCommunion"] = p.HolyCommunionDate,
            }, new() { ["dateOfCommunion"] = "holyCommunionDate", ["dateOfBaptism"] = "baptismDate" });
            if (r is not null) return r;

            // 5. Marriage Register: the member is the groom or the bride (by gender); the other party comes from the section.
            if (body.TryGetProperty("marriage", out var mar) && mar.ValueKind == JsonValueKind.Object)
            {
                var me = p.Gender == "F" ? "bride" : "groom";
                var other = me == "groom" ? "bride" : "groom";
                var copied = new Dictionary<string, object?>
                {
                    [$"{me}ParishionerId"] = p.Id, [$"{me}FamilyId"] = p.FamilyId, [$"{me}HouseName"] = family?.Name,
                    [$"{me}BaptismName"] = baptismName, [$"{me}CivilName"] = p.Name,
                    [$"{me}FatherName"] = p.FatherName, [$"{me}MotherName"] = p.MotherName,
                    [$"{me}Parish"] = parish, [$"{me}Diocese"] = diocese,
                    [$"{me}DateOfBirth"] = p.DateOfBirth, [$"{me}DateOfBaptism"] = p.BaptismDate,
                    [$"{other}CivilName"] = p.SpouseName, ["dateOfMarriage"] = p.MarriageDate,
                };
                // The section sends the spouse as "spouse…" (e.g. spouseFatherName); turn that into bride… / groom….
                var data = new Dictionary<string, object?>(copied);
                foreach (var prop in mar.EnumerateObject())
                    data[prop.Name.StartsWith("spouse") ? other + prop.Name["spouse".Length..] : prop.Name] = prop.Value;
                var (_, errs, n) = await reg.Get("marriages").SaveAsync(db, null, JsonSerializer.SerializeToElement(data));
                if (errs.Count > 0)
                {
                    var toMember = new Dictionary<string, string> { ["dateOfMarriage"] = "marriageDate", [$"{me}DateOfBirth"] = "dateOfBirth", [$"{me}DateOfBaptism"] = "baptismDate" };
                    return Results.ValidationProblem(errs.ToDictionary(
                        e => toMember.TryGetValue(e.Key, out var mk) ? mk
                           : e.Key.StartsWith(other) ? "marriage.spouse" + e.Key[other.Length..]
                           : mar.TryGetProperty(e.Key, out _) ? $"marriage.{e.Key}" : "marriage._",
                        e => e.Value));
                }
                notes.AddRange(n);
            }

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
            return Results.Created($"/api/m/parishioners/{memberId}", new { id = memberId, notes = notes.Distinct().ToList() });
        });
    }
}

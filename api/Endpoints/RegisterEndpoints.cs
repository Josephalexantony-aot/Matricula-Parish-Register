using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;
using Cdms.Api.Modules;

namespace Cdms.Api.Endpoints;

/// <summary>
/// Register helpers around the generic module API (docs/build/registers.md):
/// pre-filling a new register entry from a member/family (legacy "New Entry" from the member screen, spec §1.1)
/// and listing every register entry linked to a parishioner or family.
/// </summary>
public static class RegisterEndpoints
{
    public record RegisterLink(string Module, string ModuleTitle, Guid Id, string Title, DateOnly? Date, string? Role);

    private static readonly string[] PersonModules = ["baptisms", "communions", "confirmations", "deaths"];
    private static readonly string[] CoupleModules = ["betrothals", "marriages"];
    private static readonly string[] FamilyModules = ["transfers", "tombs"];

    public static void MapRegisters(this WebApplication app)
    {
        app.MapGet("/api/prefill/{module}", async (string module, Guid? parishionerId, Guid? familyId, string? side, ParishDbContext db, ModuleRegistry reg) =>
        {
            if (!reg.TryGet(module, out var handler)) return Results.NotFound();
            var key = handler.Def.Key;
            if (!PersonModules.Contains(key) && !CoupleModules.Contains(key) && !FamilyModules.Contains(key)) return Results.NotFound();

            Parishioner? person = null;
            if (parishionerId is { } pid)
            {
                person = await db.Parishioners.AsNoTracking().FirstOrDefaultAsync(p => p.Id == pid);
                if (person is null) return Results.NotFound();
            }
            Family? family = null;
            if ((familyId ?? person?.FamilyId) is { } fid)
            {
                family = await db.Families.AsNoTracking().FirstOrDefaultAsync(f => f.Id == fid);
                if (family is null && familyId is not null) return Results.NotFound();
            }
            var settings = await db.Settings.AsNoTracking().FirstOrDefaultAsync();

            var v = new Dictionary<string, object?>();
            if (FamilyModules.Contains(key)) await PrefillFamily(v, key, family, settings, db);
            else if (CoupleModules.Contains(key)) PrefillCouple(v, key, person, family, settings, side);
            else PrefillPerson(v, key, person, family, settings);
            if (key == "confirmations" && person is not null
                && await db.Set<BaptismRecord>().AsNoTracking().Where(b => b.ParishionerId == person.Id).OrderByDescending(b => b.DateOfBaptism)
                       .Select(b => new { b.PlaceOfBirth, b.BaptisedAt }).FirstOrDefaultAsync() is { } bap)
            {
                v["placeOfBirth"] = bap.PlaceOfBirth;      // from the member's baptism entry, if there is one
                v["placeOfBaptism"] = bap.BaptisedAt;
            }

            // Only the module's own fields, without empty values; plus "<key>Title" for links.
            var fields = handler.Def.Fields.ToDictionary(f => f.Key);
            var result = v.Where(kv => fields.ContainsKey(kv.Key) && kv.Value is not null && !(kv.Value is string s && s.Length == 0))
                          .ToDictionary(kv => kv.Key, kv => kv.Value);
            foreach (var (k, val) in result.ToList())
                if (val is Guid g && fields[k] is { Type: FieldType.Reference, Ref: { } r })
                    result[k + "Title"] = (await reg.Get(r).TitlesAsync(db, [g])).GetValueOrDefault(g);
            return Results.Ok(result);
        });

        app.MapGet("/api/parishioners/{id:guid}/registers", async (Guid id, ParishDbContext db, ModuleRegistry reg) =>
        {
            if (!await db.Parishioners.AnyAsync(p => p.Id == id)) return Results.NotFound();
            var list = new List<RegisterLink>();
            await Collect(list, reg, "baptisms", db.BaptismRecords.Where(x => x.ParishionerId == id), x => Catalog.PersonTitle(x.PetName, x.BaptismName), x => x.DateOfBaptism, _ => null);
            await Collect(list, reg, "communions", db.Set<HolyCommunionRecord>().Where(x => x.ParishionerId == id), x => x.Title, x => x.DateOfCommunion, _ => null);
            await Collect(list, reg, "confirmations", db.Set<ConfirmationRecord>().Where(x => x.ParishionerId == id), x => x.Title, x => x.DateOfConfirmation, _ => null);
            await Collect(list, reg, "betrothals", db.Set<BetrothalRecord>().Where(x => x.GroomParishionerId == id || x.BrideParishionerId == id), x => x.Title, x => x.DateOfBetrothal,
                x => x.GroomParishionerId == id ? "Groom" : "Bride");
            await Collect(list, reg, "marriages", db.Set<MarriageRecord>().Where(x => x.GroomParishionerId == id || x.BrideParishionerId == id), x => x.Title, x => x.DateOfMarriage,
                x => x.GroomParishionerId == id ? "Groom" : "Bride");
            await Collect(list, reg, "deaths", db.Set<DeathRecord>().Where(x => x.ParishionerId == id), x => x.Title, x => x.DateOfDeath, _ => null);
            return Results.Ok(list);
        });

        app.MapGet("/api/families/{id:guid}/registers", async (Guid id, ParishDbContext db, ModuleRegistry reg) =>
        {
            if (!await db.Families.AnyAsync(f => f.Id == id)) return Results.NotFound();
            var list = new List<RegisterLink>();
            await Collect(list, reg, "baptisms", db.BaptismRecords.Where(x => x.FamilyId == id), x => Catalog.PersonTitle(x.PetName, x.BaptismName), x => x.DateOfBaptism, _ => null);
            await Collect(list, reg, "communions", db.Set<HolyCommunionRecord>().Where(x => x.FamilyId == id), x => x.Title, x => x.DateOfCommunion, _ => null);
            await Collect(list, reg, "confirmations", db.Set<ConfirmationRecord>().Where(x => x.FamilyId == id), x => x.Title, x => x.DateOfConfirmation, _ => null);
            await Collect(list, reg, "betrothals", db.Set<BetrothalRecord>().Where(x => x.GroomFamilyId == id || x.BrideFamilyId == id), x => x.Title, x => x.DateOfBetrothal,
                x => x.GroomFamilyId == id ? "Groom's family" : "Bride's family");
            await Collect(list, reg, "marriages", db.Set<MarriageRecord>().Where(x => x.GroomFamilyId == id || x.BrideFamilyId == id), x => x.Title, x => x.DateOfMarriage,
                x => x.GroomFamilyId == id ? "Groom's family" : "Bride's family");
            await Collect(list, reg, "deaths", db.Set<DeathRecord>().Where(x => x.FamilyId == id), x => x.Title, x => x.DateOfDeath, _ => null);
            await Collect(list, reg, "tombs", db.Set<FamilyTombRecord>().Where(x => x.FamilyId == id), x => x.TombNo is null ? x.FamilyName : $"{x.FamilyName} (tomb {x.TombNo})", x => x.RegistrationDate, _ => null);
            await Collect(list, reg, "transfers", db.Set<TransferRecord>().Where(x => x.FamilyId == id), x => x.ToParish is null ? x.FamilyName : $"{x.FamilyName} → {x.ToParish}", x => x.DateOfTransfer, _ => null);
            return Results.Ok(list);
        });
    }

    private static async Task Collect<T>(List<RegisterLink> list, ModuleRegistry reg, string module, IQueryable<T> query,
        Func<T, string> title, Func<T, DateOnly?> date, Func<T, string?> role) where T : Record
    {
        if (!reg.TryGet(module, out var h)) return;
        var rows = await query.AsNoTracking().ToListAsync();
        list.AddRange(rows.OrderBy(date).Select(x => new RegisterLink(h.Def.Key, h.Def.Title, x.Id, title(x), date(x), role(x))));
    }

    // ------------------------------------------------------------------ prefill


    private static void PrefillPerson(Dictionary<string, object?> v, string module, Parishioner? p, Family? f, ParishSettings? s)
    {
        v["parishionerId"] = p?.Id;
        v["familyId"] = f?.Id;
        v["houseName"] = f?.Name;
        v["parish"] = s?.ParishName;
        v["diocese"] = s?.Diocese;
        v["vicar"] = s?.VicarName;
        if (p is null) return;

        v["baptismName"] = p.BaptismalName;
        v[module == "baptisms" ? "petName" : "civilName"] = p.Name;
        v["gender"] = p.Gender;
        v["fatherName"] = p.FatherName;
        v["motherName"] = p.MotherName;
        v["dateOfBirth"] = p.DateOfBirth;
        v["dateOfBaptism"] = p.BaptismDate;
        switch (module)
        {
            case "baptisms":
                v["dateOfConfirmation"] = p.ConfirmationDate;
                v["dateOfHolyCommunion"] = p.HolyCommunionDate;
                break;
            case "communions":
                v["dateOfCommunion"] = p.HolyCommunionDate;
                v["dateOfConfirmation"] = p.ConfirmationDate;
                break;
            case "confirmations":
                v["dateOfConfirmation"] = p.ConfirmationDate;
                break;
            case "deaths":
                v["spouseName"] = p.SpouseName;
                v["dateOfConfirmation"] = p.ConfirmationDate;
                v["dateOfCommunion"] = p.HolyCommunionDate;
                break;
        }
    }

    /// <summary>Fills the member's side (groom if male, bride if female) of a betrothal / marriage entry.</summary>
    private static void PrefillCouple(Dictionary<string, object?> v, string module, Parishioner? p, Family? f, ParishSettings? s, string? chosenSide = null)
    {
        // the side the member was chosen for (Groom / Bride drop-down), else by gender
        var side = chosenSide is "groom" or "bride" ? chosenSide : p?.Gender == Gender.Female ? "bride" : "groom";
        v[side + "FamilyId"] = f?.Id;
        v[side + "HouseName"] = f?.Name;
        if (p is null) return;
        v[side + "ParishionerId"] = p.Id;
        v[side + "BaptismName"] = p.BaptismalName;
        v[side + "CivilName"] = p.Name;
        if (module == "betrothals") v[side + "Gender"] = p.Gender;
        v[side + "DateOfCommunion"] = p.HolyCommunionDate;
        v[side + "FatherName"] = p.FatherName;
        v[side + "MotherName"] = p.MotherName;
        v[side + "Parish"] = s?.ParishName;
        v[side + "Diocese"] = s?.Diocese;
        v[side + "DateOfBirth"] = p.DateOfBirth;
        v[side + "DateOfBaptism"] = p.BaptismDate;
        v["vicar"] = s?.VicarName;
        v[side + "DateOfConfirmation"] = p.ConfirmationDate;
        if (module != "betrothals") v["dateOfMarriage"] = p.MarriageDate;
    }

    private static async Task PrefillFamily(Dictionary<string, object?> v, string module, Family? f, ParishSettings? s, ParishDbContext db)
    {
        if (module == "transfers")
        {
            v["fromParish"] = s?.ParishName;
            v["fromDiocese"] = s?.Diocese;
        }
        if (f is null) return;
        v["familyId"] = f.Id;
        v["familyName"] = f.Name;
        if (module != "transfers") return;

        v["headOfFamily"] = f.HeadPerson;
        if (f.WardId is { } wid && await db.Wards.AsNoTracking().FirstOrDefaultAsync(w => w.Id == wid) is { } ward)
            v["ward"] = $"{ward.WardNo}. {ward.Name}";
        var members = await db.Parishioners.AsNoTracking()
            .Where(p => p.FamilyId == f.Id && (p.Status == PersonStatus.ToTransfer || p.Status == PersonStatus.TransferredOut))
            .OrderBy(p => p.SortOrder).ThenBy(p => p.Name)
            .Select(p => new { p.Name, p.BaptismalName })
            .ToListAsync();
        v["membersNames"] = string.Join(", ", members.Select(m => string.IsNullOrEmpty(m.BaptismalName) ? m.Name : $"{m.Name} ({m.BaptismalName})"));
    }
}

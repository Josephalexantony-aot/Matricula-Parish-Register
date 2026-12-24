using Microsoft.EntityFrameworkCore;
using Cdms.Api.Certificates;
using Cdms.Api.Data;
using Cdms.Api.Modules;
using Cdms.Api.Security;

namespace Cdms.Api.Endpoints;

public record IssueCertificateInput(
    string Type, Guid RecordId, string? Party, DateOnly? IssueDate,
    string? SignedBy, string? IssuedBy, string? ReceivedBy, string? Remarks);

public static class CertificateEndpoints
{
    public static void MapCertificates(this WebApplication app)
    {
        var c = app.MapGroup("/api/certificates");

        c.MapGet("/types", () => CertificateTypes.All);

        c.MapGet("", async (ParishDbContext db, string? q, string? type, int page = 1, int pageSize = 25) =>
        {
            var query = db.Certificates.AsNoTracking();
            if (!string.IsNullOrWhiteSpace(type)) query = query.Where(x => x.TypeKey == type);
            // Every word typed must match the name or the house name; a number also matches the certificate number or original number.
            var words = SearchText.Tokens(q);
            foreach (var w in words)
            {
                var like = SearchText.Pattern(w);
                var isNo = int.TryParse(w, out var no);
                var isLong = long.TryParse(w, out var legacyNo);
                query = query.Where(x => (isNo && x.SerialNo == no) || (isLong && x.LegacyId == legacyNo)
                    || EF.Functions.Like(x.Name, like, SearchText.Escape) || EF.Functions.Like(x.HouseName ?? "", like, SearchText.Escape));
            }
            var total = await query.CountAsync();
            var items = await query.OrderByDescending(x => x.SerialNo)
                .Skip((Math.Max(page, 1) - 1) * pageSize).Take(Math.Clamp(pageSize, 1, 100))
                .Select(x => new
                {
                    x.Id, x.SerialNo, x.TypeKey, x.CertificateType, x.Name, x.HouseName, x.IssueDate, x.SignedBy, x.ReceivedBy,
                    x.SourceModule, x.SourceId, imported = x.LegacyId != null, originalNo = x.LegacyId,
                })
                .ToListAsync();
            var types = await db.Certificates.Select(x => x.TypeKey).Distinct().ToListAsync();
            return new { total, page, pageSize, items, types = CertificateTypes.All.Concat(CertificateTypes.Retired).Where(t => types.Contains(t.Key)).Select(t => new { t.Key, t.Name }) };
        });

        c.MapPost("/issue", async (ParishDbContext db, ModuleRegistry reg, IssueCertificateInput input) =>
        {
            var type = CertificateTypes.FindIssuable(input.Type);
            if (type is null) return Invalid("type", "Unknown certificate type.");
            if (!reg.TryGet(type.Source, out var handler)) return Invalid("type", $"The {type.Source} register is not available yet.");
            var record = await handler.GetAsync(db, input.RecordId);
            if (record is null) return Invalid("recordId", "The record was not found.");
            if (type.Parties is not null && (input.Party is null || !type.Parties.Contains(input.Party)))
                return Invalid("party", $"Choose who the certificate is for: {string.Join(" or ", type.Parties)}.");
            var settings = await db.Settings.AsNoTracking().FirstOrDefaultAsync();
            // Missing parish details never stop a certificate: the page warns, and the certificate is issued and printed anyway.

            var (personId, familyId, name, house) = Describe(type, record, input.Party);
            await using var tx = await db.Database.BeginTransactionAsync();
            var next = (await db.Certificates.MaxAsync(x => (int?)x.SerialNo) ?? 0) + 1;
            var cert = new CertificateIssue
            {
                SerialNo = next,
                TypeKey = type.Key,
                CertificateType = type.Name,
                SourceModule = type.Source,
                SourceId = input.RecordId,
                Party = input.Party,
                ParishionerId = personId,
                FamilyId = familyId,
                Name = name,
                HouseName = house,
                IssueDate = input.IssueDate ?? DateOnly.FromDateTime(DateTime.Today),
                SignedBy = Clean(input.SignedBy) ?? settings?.VicarName,
                IssuedBy = Clean(input.IssuedBy) ?? "Vicar",
                ReceivedBy = Clean(input.ReceivedBy),
                Remarks = Clean(input.Remarks),
            };
            db.Certificates.Add(cert);
            await db.SaveChangesAsync();
            await tx.CommitAsync();
            return Results.Created($"/api/certificates/{cert.Id}", new { cert.Id, cert.SerialNo });
        });

        // Everything a certificate layout needs, read live (a reprint reflects later corrections, as in the old system).
        c.MapGet("/{id:guid}", async (ParishDbContext db, ModuleRegistry reg, Guid id) =>
        {
            var cert = await db.Certificates.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
            return cert is null ? Results.NotFound() : Results.Ok(await Bundle(db, reg, cert));
        });

        // The same, for a certificate not issued yet (the member page's Preview / Issue): nothing is saved, the
        // certificate No. shows as 0 and the date as today.
        // A new, unsaved register entry has no recordId: the bundle then carries everything but the record, which the editor fills in live.
        c.MapGet("/preview", async (ParishDbContext db, ModuleRegistry reg, string type, Guid? recordId, string? party) =>
        {
            var t = CertificateTypes.FindIssuable(type);
            if (t is null || !reg.TryGet(t.Source, out var handler)) return Results.NotFound();
            var record = recordId is Guid rid ? await handler.GetAsync(db, rid) : new Dictionary<string, object?>();
            if (record is null) return Results.NotFound();
            var settings = await db.Settings.AsNoTracking().FirstOrDefaultAsync();
            var (personId, familyId, name, house) = Describe(t, record, party);
            var stub = new CertificateIssue
            {
                SerialNo = 0, TypeKey = t.Key, CertificateType = t.Name, SourceModule = t.Source, SourceId = recordId, Party = party,
                ParishionerId = personId, FamilyId = familyId, Name = name, HouseName = house,
                IssueDate = DateOnly.FromDateTime(DateTime.Today), SignedBy = settings?.VicarName, IssuedBy = "Vicar",
            };
            return Results.Ok(await Bundle(db, reg, stub));
        });
    }

    /// <summary>Everything a certificate layout needs for <paramref name="cert"/>, read live from the records.</summary>
    private static async Task<object> Bundle(ParishDbContext db, ModuleRegistry reg, CertificateIssue cert)
    {
        var type = CertificateTypes.Find(cert.TypeKey);
        var parish = await db.Settings.AsNoTracking().FirstOrDefaultAsync() ?? new ParishSettings();

        Dictionary<string, object?>? source = null;
        if (cert.SourceModule is not null && cert.SourceId is Guid sid && reg.TryGet(cert.SourceModule, out var h))
            source = await h.GetAsync(db, sid);

        // People and families linked from the source record (e.g. groom and bride), by field key.
        var linked = new Dictionary<string, object?>();
        if (source is not null && reg.TryGet(cert.SourceModule!, out var sh))
            foreach (var f in sh.Def.Fields.Where(f => f.Type == FieldType.Reference && f.Ref is "parishioners" or "families"))
                if (source.GetValueOrDefault(f.Key) is Guid lid)
                    linked[f.Key] = await reg.Get(f.Ref!).GetAsync(db, lid);

        var person = cert.ParishionerId is Guid pid ? await reg.Get("parishioners").GetAsync(db, pid) : null;
        var familyId = cert.FamilyId ?? (person?.GetValueOrDefault("familyId") as Guid?);
        var family = familyId is Guid fid ? await reg.Get("families").GetAsync(db, fid) : null;
        if (family?.GetValueOrDefault("wardId") is Guid wardId)
            family["wardNo"] = await db.Wards.Where(w => w.Id == wardId).Select(w => (int?)w.WardNo).FirstOrDefaultAsync();

        // Family certificates list the members with their sacrament records.
        List<object>? members = null;
        if (familyId is Guid famId && cert.TypeKey is "aalmasthithi" or "transfer")
        {
            var statuses = cert.TypeKey == "transfer" ? new[] { PersonStatus.TransferredOut } : new[] { PersonStatus.Active };
            var memberIds = await db.Parishioners.AsNoTracking()
                .Where(p => p.FamilyId == famId && statuses.Contains(p.Status))
                .OrderByDescending(p => p.IsFamilyHead).ThenBy(p => p.SortOrder).ThenBy(p => p.DateOfBirth)
                .Select(p => p.Id).ToListAsync();
            members = [];
            foreach (var mid in memberIds)
                members.Add(new { person = await reg.Get("parishioners").GetAsync(db, mid), registers = await RegistersOf(db, reg, mid) });
        }

        return new { certificate = cert, type, parish, source, linked, person, family, members };
    }

    /// <summary>All register entries (full records) that link to a parishioner, grouped by module key.</summary>
    private static async Task<Dictionary<string, List<Dictionary<string, object?>>>> RegistersOf(ParishDbContext db, ModuleRegistry reg, Guid personId)
    {
        var result = new Dictionary<string, List<Dictionary<string, object?>>>();
        foreach (var def in reg.All.Where(d => d.Menu == "Registers"))
        {
            var h = reg.Get(def.Key);
            foreach (var f in def.Fields.Where(f => f.Type == FieldType.Reference && f.Ref == "parishioners"))
            {
                var list = await h.ListAsync(db, new ListQuery(null, 1, 20, null, null, new() { [f.Key] = personId.ToString() }));
                foreach (var item in (IEnumerable<Dictionary<string, object?>>)list.GetType().GetProperty("items")!.GetValue(list)!)
                {
                    var full = await h.GetAsync(db, (Guid)item["id"]!);
                    if (full is null) continue;
                    full["_role"] = f.Label;
                    (result.TryGetValue(def.Key, out var l) ? l : result[def.Key] = []).Add(full);
                }
            }
        }
        return result;
    }

    /// <summary>Who the certificate is about, for the certificate log.</summary>
    private static (Guid? PersonId, Guid? FamilyId, string Name, string? House) Describe(CertificateType type, Dictionary<string, object?> r, string? party)
    {
        Guid? G(string k) => r.GetValueOrDefault(k) as Guid?;
        string? S(string k) => r.GetValueOrDefault(k) as string;
        var title = S("_title") ?? "";
        if (type.Source == "families") return (null, G("id"), S("headPerson") ?? title, S("name"));
        if (type.Source == "parishioners") return (G("id"), G("familyId"), title, S("familyIdTitle"));
        if (party is "Groom") return (G("groomParishionerId"), G("groomFamilyId"), S("groomCivilName") ?? S("groomBaptismName") ?? title, S("groomHouseName"));
        if (party is "Bride") return (G("brideParishionerId"), G("brideFamilyId"), S("brideCivilName") ?? S("brideBaptismName") ?? title, S("brideHouseName"));
        var person = G("parishionerId") ?? G("brideParishionerId") ?? G("groomParishionerId");
        var family = G("familyId") ?? G("brideFamilyId") ?? G("groomFamilyId");
        var name = r.ContainsKey("groomBaptismName") ? $"{S("groomCivilName") ?? S("groomBaptismName")} & {S("brideCivilName") ?? S("brideBaptismName")}" : title;
        return (person, family, name, S("houseName") ?? S("familyName") ?? S("familyIdTitle"));
    }

    private static IResult Invalid(string field, string message) => Results.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });
    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}

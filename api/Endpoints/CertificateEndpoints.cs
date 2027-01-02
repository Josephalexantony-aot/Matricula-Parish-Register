using Microsoft.EntityFrameworkCore;
using Cdms.Api.Certificates;
using Cdms.Api.Data;
using Cdms.Api.Modules;
using Cdms.Api.Security;
using System.Text.Json;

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
                .Skip(Paging.Skip(page, pageSize)).Take(Paging.Size(pageSize))
                .Select(x => new
                {
                    x.Id, x.SerialNo, x.TypeKey, x.CertificateType, x.Name, x.HouseName, x.IssueDate, x.SignedBy, x.ReceivedBy,
                    x.SourceModule, x.SourceId, imported = x.LegacyId != null, originalNo = x.LegacyId, revision = x.Revision < 1 ? 1 : x.Revision,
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
            var snapshot = JsonSerializer.Serialize(record);

            // The same certificate (type, record, party) already issued: update it — same number — and keep its history.
            var existing = await db.Certificates
                .Where(x => x.TypeKey == type.Key && x.SourceId == input.RecordId && x.Party == input.Party)
                .OrderByDescending(x => x.SerialNo).FirstOrDefaultAsync();
            if (existing is not null)
            {
                if (!await db.CertificateRevisions.AnyAsync(r => r.CertificateId == existing.Id))
                    db.CertificateRevisions.Add(Revision(existing, 1, "Issued (before history was kept)", null));
                existing.Revision = Math.Max(existing.Revision, 1) + 1;
                existing.ParishionerId = personId; existing.FamilyId = familyId;
                existing.Name = name; existing.HouseName = house;
                existing.IssueDate = input.IssueDate ?? DateOnly.FromDateTime(DateTime.Today);
                existing.SignedBy = Clean(input.SignedBy);   // as typed: no name filled in from Parish settings
                existing.IssuedBy = Clean(input.IssuedBy) ?? "Vicar";
                if (Clean(input.ReceivedBy) is { } rb) existing.ReceivedBy = rb;
                existing.Remarks = Clean(input.Remarks);   // the certificate's own remarks (member certificates): as typed, may be cleared
                db.CertificateRevisions.Add(Revision(existing, existing.Revision, "Updated", snapshot));
                await db.SaveChangesAsync();
                await tx.CommitAsync();
                return Results.Ok(new { existing.Id, existing.SerialNo, updated = true, revision = existing.Revision });
            }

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
                SignedBy = Clean(input.SignedBy),
                IssuedBy = Clean(input.IssuedBy) ?? "Vicar",
                ReceivedBy = Clean(input.ReceivedBy),
                Remarks = Clean(input.Remarks),
            };
            db.Certificates.Add(cert);
            db.CertificateRevisions.Add(Revision(cert, 1, "Issued", snapshot));
            await db.SaveChangesAsync();
            await tx.CommitAsync();
            return Results.Created($"/api/certificates/{cert.Id}", new { cert.Id, cert.SerialNo, updated = false, revision = 1 });
        });

        // The certificate already issued for this type / record / party, if any (the Issue window then says it will update it).
        // Delete an issued certificate (and its update history): for the system administrator only (administrator password).
        // Its number is not given again; the deletion is in the activity log.
        c.MapDelete("/{id:guid}", async (Guid id, ParishDbContext db) =>
        {
            var x = await db.Certificates.FirstOrDefaultAsync(z => z.Id == id);
            if (x is null) return Results.NotFound();
            // Anyone may delete (Jan 2027); nothing is lost: the update history (revisions) is kept, and the Activity log keeps
            // what the certificate was (the deletion is recorded with all its details), and when. Its number is not given again.
            db.Certificates.Remove(x);
            db.Log("CertificateDeleted", $"Deleted {x.CertificateType} No. {x.LegacyId ?? x.SerialNo} ({x.Name}{(x.HouseName is { Length: > 0 } h ? $", {h}" : "")}), issued {x.IssueDate:dd-MM-yyyy}", "CertificateIssue", id);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        c.MapGet("/existing", async (ParishDbContext db, string type, Guid recordId, string? party) =>
        {
            var x = await db.Certificates.AsNoTracking()
                .Where(x => x.TypeKey == type && x.SourceId == recordId && x.Party == party)
                .OrderByDescending(x => x.SerialNo)
                .Select(x => new { x.Id, x.SerialNo, x.LegacyId, x.IssueDate, revision = x.Revision < 1 ? 1 : x.Revision, x.UpdatedAt, x.Remarks })
                .FirstOrDefaultAsync();
            return Results.Ok(new { certificate = x });
        });

        // A certificate's update history, newest first, each with what changed in the printed record since the line before.
        c.MapGet("/{id:guid}/history", async (ParishDbContext db, ModuleRegistry reg, Guid id) =>
        {
            var cert = await db.Certificates.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
            var revs = await db.CertificateRevisions.AsNoTracking().Where(r => r.CertificateId == id).OrderBy(r => r.Revision).ToListAsync();
            // A deleted certificate: its history is kept; where it came from and when it was deleted are in the Activity log.
            AuditEntry? deletion = null;
            string? sourceModule = cert?.SourceModule;
            if (cert is null)
            {
                deletion = await db.AuditLog.AsNoTracking().Where(a => a.EntityId == id && a.Action == "Delete" && a.Entity == nameof(CertificateIssue))
                    .OrderByDescending(a => a.Id).FirstOrDefaultAsync();
                if (revs.Count == 0 && deletion is null) return Results.NotFound();
                if (deletion?.Changes is { } ch && JsonSerializer.Deserialize<Dictionary<string, string?>>(ch) is { } old)
                    sourceModule = old.GetValueOrDefault("SourceModule");
            }
            var labels = sourceModule is not null && reg.TryGet(sourceModule, out var h)
                ? h.Def.Fields.Where(f => !f.Hidden).ToDictionary(f => f.Key, f => f.Label) : [];
            var lines = new List<object>();
            Dictionary<string, JsonElement>? prev = null;
            foreach (var r in revs)
            {
                var snap = r.Snapshot is null ? null : JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(r.Snapshot);
                var changes = new List<object>();
                if (prev is not null && snap is not null)
                    foreach (var (key, label) in labels)
                    {
                        var a = prev.TryGetValue(key, out var av) ? Text(av) : null;
                        var b = snap.TryGetValue(key, out var bv) ? Text(bv) : null;
                        if (a != b) changes.Add(new { field = label, from = a, to = b });
                    }
                lines.Add(new { r.Revision, r.Action, at = r.CreatedAt, r.IssueDate, r.SignedBy, r.IssuedBy, r.Name, r.HouseName, changes, known = snap is not null });
                if (snap is not null) prev = snap;
            }
            if (deletion is not null)
                lines.Add(new { Revision = revs.Count + 1, Action = "Deleted", at = deletion.At, IssueDate = (DateOnly?)null, SignedBy = (string?)null,
                    IssuedBy = (string?)null, Name = await db.AuditLog.AsNoTracking().Where(x => x.EntityId == id && x.Action == "CertificateDeleted")
                        .OrderByDescending(x => x.Id).Select(x => x.Summary).FirstOrDefaultAsync() ?? "Deleted", HouseName = (string?)null, changes = new List<object>(), known = true });
            lines.Reverse();
            return Results.Ok(new { revision = Math.Max(cert?.Revision ?? revs.Count, 1), lines, deleted = cert is null });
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
                IssueDate = DateOnly.FromDateTime(DateTime.Today), SignedBy = null, IssuedBy = "Vicar",
            };
            return Results.Ok(await Bundle(db, reg, stub));
        });
    }

    /// <summary>Everything a certificate layout needs for <paramref name="cert"/>, read live from the records.</summary>
    internal static async Task<object> Bundle(ParishDbContext db, ModuleRegistry reg, CertificateIssue cert, Dictionary<string, object?>? sourceOverride = null)
    {
        var type = CertificateTypes.Find(cert.TypeKey);
        var parish = await db.Settings.AsNoTracking().FirstOrDefaultAsync() ?? new ParishSettings();

        Dictionary<string, object?>? source = sourceOverride;
        if (source is null && cert.SourceModule is not null && cert.SourceId is Guid sid && reg.TryGet(cert.SourceModule, out var h))
            source = await h.GetAsync(db, sid);
        // The record is gone (e.g. the member was deleted): the certificate still reprints, from what was last printed.
        if (source is null && cert.SourceId is not null && cert.Id != Guid.Empty
            && await db.CertificateRevisions.AsNoTracking().Where(r => r.CertificateId == cert.Id && r.Snapshot != null)
                   .OrderByDescending(r => r.Revision).Select(r => r.Snapshot).FirstOrDefaultAsync() is { } snap)
            source = JsonSerializer.Deserialize<Dictionary<string, object?>>(snap);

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
            // a transfer made from the family page names its members (they may since be in a new family here)
            var chosen = cert.TypeKey == "transfer" ? IdList(source?.GetValueOrDefault("memberIds")) : null;
            var memberIds = await db.Parishioners.AsNoTracking()
                .Where(p => chosen != null ? chosen.Contains(p.Id) : p.FamilyId == famId && statuses.Contains(p.Status))
                .OrderByDescending(p => p.IsFamilyHead).ThenBy(p => p.SortOrder).ThenBy(p => p.DateOfBirth)
                .Select(p => p.Id).ToListAsync();
            members = [];
            foreach (var mid in memberIds)
                members.Add(new { person = await reg.Get("parishioners").GetAsync(db, mid), registers = await RegistersOf(db, reg, mid) });
        }

        return new { certificate = cert, type, parish, source, linked, person, family, members };
    }

    /// <summary>"id,id,…" (or a JSON string of it) → the ids; null when empty.</summary>
    internal static List<Guid>? IdList(object? value)
    {
        var text = value is JsonElement { ValueKind: JsonValueKind.String } je ? je.GetString() : value?.ToString();
        var ids = (text ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(x => Guid.TryParse(x, out var g) ? g : Guid.Empty).Where(g => g != Guid.Empty).ToList();
        return ids.Count > 0 ? ids : null;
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

    /// <summary>
    /// The Certificate Center lists each certificate with the name and house it was issued for. When a record a certificate
    /// was printed from is corrected (or changed by the member sync), those are brought up to date, as a reprint already is.
    /// </summary>
    internal static async Task RefreshNamesAsync(ParishDbContext db, ModuleRegistry reg, IReadOnlyCollection<Guid> sourceIds)
    {
        if (sourceIds.Count == 0) return;
        var ids = sourceIds.ToList();
        var certs = await db.Certificates.Where(c => c.SourceId != null && ids.Contains(c.SourceId.Value)).ToListAsync();
        if (certs.Count == 0) return;
        foreach (var g in certs.GroupBy(c => (c.SourceModule, c.SourceId)))
        {
            if (g.Key.SourceModule is null || !reg.TryGet(g.Key.SourceModule, out var h)) continue;
            var record = await h.GetAsync(db, g.Key.SourceId!.Value);
            if (record is null) continue;
            foreach (var c in g)
            {
                var type = CertificateTypes.Find(c.TypeKey);
                if (type is null) continue;
                var (_, _, name, house) = Describe(type, record, c.Party);
                if (!string.IsNullOrWhiteSpace(name) && c.Name != name) c.Name = name;
                if (c.HouseName != house) c.HouseName = house;
            }
        }
        await db.SaveChangesAsync();
    }

    private static CertificateRevision Revision(CertificateIssue c, int revision, string action, string? snapshot) => new()
    {
        CertificateId = c.Id, Revision = revision, Action = action, IssueDate = c.IssueDate, SignedBy = c.SignedBy, IssuedBy = c.IssuedBy,
        Name = c.Name, HouseName = c.HouseName, Snapshot = snapshot,
        CreatedAt = action.StartsWith("Issued (") ? c.CreatedAt : DateTime.UtcNow,
    };

    /// <summary>A snapshot value as text (dates as DD-MM-YYYY), or null when empty.</summary>
    private static string? Text(JsonElement v) => v.ValueKind switch
    {
        JsonValueKind.Null or JsonValueKind.Undefined => null,
        JsonValueKind.String => v.GetString() is { Length: > 0 } s
            ? (DateOnly.TryParseExact(s, "yyyy-MM-dd", out var d) ? d.ToString("dd-MM-yyyy") : s) : null,
        JsonValueKind.True => "Yes", JsonValueKind.False => "No",
        _ => v.GetRawText(),
    };

    private static IResult Invalid(string field, string message) => Results.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });
    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}

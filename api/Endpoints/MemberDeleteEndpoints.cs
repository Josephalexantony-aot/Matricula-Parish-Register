using System.Collections;
using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;
using Cdms.Api.Modules;

namespace Cdms.Api.Endpoints;

/// <summary>
/// Deleting a member (e.g. one entered twice by mistake). The usual delete refuses while anything links to the person; this
/// one lists what will happen first (the warnings), and after the user types DELETE:
///  • the member's own register entries (baptism, confirmation, Holy Communion, death, religious) are deleted too, when asked,
///    except an entry a certificate was issued from, which is kept with its link to the member removed;
///  • every other link to the member is removed (betrothal / marriage entries keep the names written on them);
///  • certificates issued for the member stay in the Certificate list and still reprint (from what was last printed);
///  • the member's photos and scans are deleted. A copy of each deleted record is kept in the history (Activity log).
/// </summary>
public static class MemberDeleteEndpoints
{
    private record Entry(string Module, string Register, Guid Id, string Title, bool HasCertificate);

    public static void MapMemberDelete(this WebApplication app)
    {
        app.MapGet("/api/members/{id:guid}/delete-check", async (ParishDbContext db, ModuleRegistry reg, Guid id) =>
        {
            var p = await db.Parishioners.AsNoTracking().Include(x => x.Family).FirstOrDefaultAsync(x => x.Id == id);
            if (p is null) return Results.NotFound();
            var (own, links) = await LinksAsync(db, reg, id);
            var certs = await db.Certificates.AsNoTracking().Where(c => c.ParishionerId == id || c.SourceId == id)
                .Select(c => c.CertificateType).ToListAsync();

            var warnings = new List<string>();
            if (own.Count > 0)
            {
                var del = own.Where(e => !e.HasCertificate).ToList();
                var keep = own.Where(e => e.HasCertificate).ToList();
                if (del.Count > 0) warnings.Add($"{Count(del.Count, "register entry", "register entries")} of this member will be deleted too (you can keep them): {string.Join(", ", del.Select(e => e.Register))}.");
                if (keep.Count > 0) warnings.Add($"{Count(keep.Count, "register entry has", "register entries have")} an issued certificate, so {(keep.Count == 1 ? "it is" : "they are")} kept, no longer linked to a member: {string.Join(", ", keep.Select(e => e.Register))}.");
            }
            if (links.Count > 0)
                warnings.Add($"{Count(links.Count, "other entry links", "other entries link")} to this member ({string.Join(", ", links.GroupBy(l => l).Select(g => g.Count() > 1 ? $"{g.Key} ×{g.Count()}" : g.Key))}). The link is removed; the names written on them stay.");
            if (certs.Count > 0)
                warnings.Add($"{Count(certs.Count, "certificate was", "certificates were")} issued for this member ({string.Join(", ", certs.Distinct())}). {(certs.Count == 1 ? "It stays" : "They stay")} in the Certificate list and can still be reprinted as last printed, but can no longer be updated.");
            if (p.IsFamilyHead && p.Family is not null)
                warnings.Add($"This member is the head of the family {p.Family.Name}. Choose a new head on the family's page afterwards.");
            if (p.FamilyId is { } fid && await db.Parishioners.CountAsync(x => x.FamilyId == fid) == 1)
                warnings.Add($"This is the only member of the family {p.Family?.Name}; the family is kept, with no members.");
            var attachments = await db.Attachments.CountAsync(a => a.RecordId == id);
            if (attachments > 0) warnings.Add($"{Count(attachments, "photo or scan", "photos and scans")} of this member will be deleted.");
            warnings.Add("This cannot be undone from here; a copy of the deleted details is kept in the Activity log.");

            return Results.Ok(new
            {
                name = p.Name, family = p.Family?.Name, warnings,
                ownEntries = own.Select(e => new { e.Module, e.Register, e.Id, e.Title, e.HasCertificate }),
            });
        });

        app.MapDelete("/api/members/{id:guid}", async (ParishDbContext db, ModuleRegistry reg, Guid id, string? confirm, bool deleteEntries = true) =>
        {
            if (confirm != "DELETE") return Results.Problem("Type DELETE to confirm.", statusCode: 400);
            var member = await db.Parishioners.FirstOrDefaultAsync(x => x.Id == id);
            if (member is null) return Results.NotFound();
            var (own, _) = await LinksAsync(db, reg, id);

            await using var tx = await db.Database.BeginTransactionAsync();
            // 1. the member's own register entries (none a certificate was issued from)
            var deleted = 0;
            if (deleteEntries)
                foreach (var e in own.Where(e => !e.HasCertificate))
                    if (await reg.Get(e.Module).DeleteAsync(db, e.Id))
                    {
                        await db.Attachments.Where(a => a.RecordId == e.Id).ExecuteDeleteAsync();
                        deleted++;
                    }
            // 2. every other link to the member, in every table (current and retired), is removed
            var key = id.ToString().ToUpperInvariant();
            foreach (var et in db.Model.GetEntityTypes().Where(t => t.ClrType != typeof(Parishioner)))
            {
                var table = et.GetTableName();
                if (table is null) continue;
                foreach (var prop in et.GetProperties().Where(x => x.ClrType == typeof(Guid?) && x.Name.EndsWith("ParishionerId")))
                {
                    var col = prop.GetColumnName();
#pragma warning disable EF1002 // table and column names come from the model, the value is a parameter
                    await db.Database.ExecuteSqlRawAsync($"UPDATE \"{table}\" SET \"{col}\" = NULL WHERE upper(\"{col}\") = {{0}}", key);
#pragma warning restore EF1002
                }
            }
            // 3. the member, and their photos and scans
            await reg.Get("parishioners").DeleteAsync(db, id);
            await db.Attachments.Where(a => a.RecordId == id).ExecuteDeleteAsync();
            await tx.CommitAsync();
            return Results.Ok(new { deletedEntries = deleted });
        });
    }

    /// <summary>The member's own register entries (single-person registers), and the other entries that link to them.</summary>
    private static async Task<(List<Entry> Own, List<string> Links)> LinksAsync(ParishDbContext db, ModuleRegistry reg, Guid id)
    {
        var own = new List<Entry>();
        var links = new List<string>();
        foreach (var m in reg.All.Where(m => m.Key != "parishioners"))
            foreach (var f in m.Fields.Where(f => f.Type == FieldType.Reference && f.Ref == "parishioners"))
            {
                var list = await reg.Get(m.Key).ListAsync(db, new ListQuery(null, 1, 100000, null, null, new() { [f.Key] = id.ToString() }));
                var items = (IEnumerable)list.GetType().GetProperty("items")!.GetValue(list)!;
                foreach (var row in items.Cast<IDictionary<string, object?>>())
                {
                    var rid = (Guid)row["id"]!;
                    if (f.Key == "parishionerId")
                    {
                        var title = row.TryGetValue("_title", out var t) ? t?.ToString() ?? "" : "";
                        var hasCert = await db.Certificates.AnyAsync(c => c.SourceId == rid);
                        own.Add(new Entry(m.Key, m.Title, rid, title, hasCert));
                    }
                    else links.Add(m.Title);
                }
            }
        return (own, links);
    }

    private static string Count(int n, string one, string many) => $"{n} {(n == 1 ? one : many)}";
}

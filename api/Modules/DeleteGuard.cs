using Microsoft.EntityFrameworkCore;
using Matricula.Api.Data;

namespace Matricula.Api.Modules;

/// <summary>The rule for when a record may be deleted, shared by the Delete button and the data clean-up.</summary>
public static class DeleteGuard
{
    /// <summary>Why the record must not be deleted (in plain words), or null when it may be.</summary>
    public static async Task<string?> WhyNotAsync(ParishDbContext db, ModuleRegistry reg, IModuleHandler h, Guid id)
    {
        // A record that a certificate was issued from must stay, so the certificate can always be reprinted.
        var certs = await db.Certificates.CountAsync(c => c.SourceId == id || c.ParishionerId == id || c.FamilyId == id);
        if (certs > 0)
            return $"{certs} certificate(s) were issued from or for this {h.Def.Singular.ToLowerInvariant()}, so it cannot be deleted. Correct it instead.";
        // Never leave other records pointing at nothing: refuse while anything still links to this record
        // (e.g. families in a ward), and say what, so the user can move those first.
        var inUse = new List<string>();
        foreach (var other in reg.All)
            foreach (var f in other.Fields.Where(f => f.Type == FieldType.Reference && f.Ref == h.Def.Key))
            {
                var list = await reg.Get(other.Key).ListAsync(db, new ListQuery(null, 1, 1, null, null, new() { [f.Key] = id.ToString() }));
                var n = (int)list.GetType().GetProperty("total")!.GetValue(list)!;
                if (n > 0) inUse.Add($"{n} {(n == 1 ? other.Singular.ToLowerInvariant() : other.Title.ToLowerInvariant())}");
            }
        return inUse.Count > 0
            ? $"This {h.Def.Singular.ToLowerInvariant()} is still used by {string.Join(", ", inUse)}. Move or change those first, then delete it."
            : null;
    }

    /// <summary>The same rule for many records at once (used by the data clean-up): the records that must stay, with the reason.</summary>
    public static async Task<Dictionary<Guid, string>> WhyNotManyAsync(ParishDbContext db, ModuleRegistry reg, IModuleHandler h, IReadOnlyCollection<Guid> ids)
    {
        var why = new Dictionary<Guid, string>();
        var singular = h.Def.Singular.ToLowerInvariant();
        var certs = new Dictionary<Guid, int>();
        foreach (var chunk in ids.Chunk(300))
        {
            var rows = await db.Certificates.AsNoTracking()
                .Where(c => (c.SourceId != null && chunk.Contains(c.SourceId.Value)) || (c.ParishionerId != null && chunk.Contains(c.ParishionerId.Value)) || (c.FamilyId != null && chunk.Contains(c.FamilyId.Value)))
                .Select(c => new { c.SourceId, c.ParishionerId, c.FamilyId }).ToListAsync();
            foreach (var r in rows)
                foreach (var id in new[] { r.SourceId, r.ParishionerId, r.FamilyId }.OfType<Guid>().Distinct().Where(chunk.Contains))
                    certs[id] = certs.GetValueOrDefault(id) + 1;
        }
        foreach (var (id, n) in certs) why[id] = $"{n} certificate(s) were issued from or for this {singular}, so it cannot be deleted. Correct it instead.";

        var inUse = new Dictionary<Guid, List<string>>();
        foreach (var other in reg.All)
            foreach (var f in other.Fields.Where(f => f.Type == FieldType.Reference && f.Ref == h.Def.Key))
                foreach (var (id, n) in await reg.Get(other.Key).CountReferencesAsync(db, f.Key, ids))
                {
                    if (!inUse.TryGetValue(id, out var l)) inUse[id] = l = [];
                    l.Add($"{n} {(n == 1 ? other.Singular.ToLowerInvariant() : other.Title.ToLowerInvariant())}");
                }
        foreach (var (id, l) in inUse)
            why.TryAdd(id, $"This {singular} is still used by {string.Join(", ", l)}. Move or change those first, then delete it.");
        return why;
    }
}

using Microsoft.EntityFrameworkCore;
using Matricula.Api.Data;
using Matricula.Api.Modules;
using Matricula.Api.Security;
using Matricula.Api.Services;

namespace Matricula.Api.Endpoints;

public record CleanupApplyInput(string[]? Keys, string? Confirm);

/// <summary>
/// Data clean-up for administrators: finds entries that are copies of each other (the old system had no duplicate check and could
/// save the same entry hundreds of times), shows them for review, and removes the extra copies only when an administrator confirms.
/// A backup is taken first, one copy of each group always stays, and anything a certificate or attachment depends on is left alone.
/// </summary>
public static class CleanupEndpoints
{
    /// <summary>The registers (Registers menu) and the member list.</summary>
    private static IEnumerable<IModuleHandler> Scanned(ModuleRegistry reg) =>
        reg.All.Where(d => d.AllowDelete && (d.Menu == "Registers" || d.Key == "parishioners")).Select(d => reg.Get(d.Key));

    private static async Task<List<CloneGroup>> ScanAsync(ParishDbContext db, ModuleRegistry reg)
    {
        var certs = new HashSet<Guid>();
        foreach (var c in await db.Certificates.AsNoTracking().Select(c => new { c.SourceId, c.ParishionerId, c.FamilyId }).ToListAsync())
        {
            if (c.SourceId is Guid s) certs.Add(s);
            if (c.ParishionerId is Guid p) certs.Add(p);
            if (c.FamilyId is Guid f) certs.Add(f);
        }
        var files = (await db.Attachments.AsNoTracking().Select(a => a.RecordId).ToListAsync()).ToHashSet();
        // Members first: a register copy that points at a member copy that is about to go must not be the one that is kept.
        var groups = new List<CloneGroup>();
        var doomed = new HashSet<Guid>();
        foreach (var h in Scanned(reg).OrderBy(h => h.Def.Key == "parishioners" ? 0 : 1))
        {
            var found = await h.FindCloneGroupsAsync(db, certs, files, doomed);
            groups.AddRange(found);
            if (h.Def.Key == "parishioners") foreach (var f in found) doomed.UnionWith(f.Remove);
        }
        return groups.OrderByDescending(g => g.Remove.Count).ThenBy(g => g.ModuleTitle).ToList();
    }

    public static void MapCleanup(this WebApplication app)
    {
        var g = app.MapGroup("/api/cleanup").RequireAuthorization(Policies.Admin);

        // Read-only: nothing is changed by looking.
        g.MapGet("/scan", async (ParishDbContext db, ModuleRegistry reg) =>
        {
            var groups = await ScanAsync(db, reg);
            var modules = Scanned(reg).Select(h =>
            {
                var mine = groups.Where(x => x.ModuleKey == h.Def.Key).ToList();
                return new { key = h.Def.Key, title = h.Def.Title, groups = mine.Count, removable = mine.Sum(x => x.Remove.Count) };
            }).Where(m => m.groups > 0).ToList();
            return new
            {
                scannedAt = DateTime.UtcNow,
                groups = groups.Select(x => new
                {
                    key = x.Key, module = x.ModuleKey, moduleTitle = x.ModuleTitle, tier = x.Tier, total = x.Total,
                    removable = x.Remove.Count, blocked = x.Blocked.Count, keepId = x.Keep, title = x.Title,
                    summary = x.Summary.Select(s => new { label = s.Key, value = s.Value }),
                    // Large runs of identical copies (hundreds) are almost certainly accidents; they are ticked for the reviewer.
                    suggested = x.Tier == "exact" && x.Total >= 10,
                }),
                totals = new { groups = groups.Count, removable = groups.Sum(x => x.Remove.Count), blocked = groups.Sum(x => x.Blocked.Count) },
                modules,
            };
        });

        // Removes the extra copies in the chosen groups. The scan is repeated first, so only groups that still look the same are touched.
        g.MapPost("/apply", async (CleanupApplyInput input, ParishDbContext db, ModuleRegistry reg, BackupService backups) =>
        {
            if (!string.Equals(input.Confirm?.Trim(), "CLEAN", StringComparison.OrdinalIgnoreCase))
                return Results.Problem("Type CLEAN to confirm.", statusCode: 400);
            var wanted = (input.Keys ?? []).ToHashSet();
            if (wanted.Count == 0) return Results.Problem("Choose at least one group.", statusCode: 400);

            var groups = (await ScanAsync(db, reg)).Where(x => wanted.Contains(x.Key)).ToList();
            var changed = wanted.Count - groups.Count;      // groups that no longer look the same since the scan
            if (groups.Count == 0) return Results.Problem("The chosen groups have changed since the scan. Scan again.", statusCode: 409);

            var backup = await backups.CreateAsync("before-cleanup");   // the way back: System > Backups > Restore

            int removed = 0, kept = 0;
            var skipped = new Dictionary<string, int>();
            // Registers first, members last: member copies can only go once the register copies that pointed at them have gone.
            foreach (var grp in groups.OrderBy(x => x.ModuleKey == "parishioners" ? 1 : 0).ThenByDescending(x => x.Remove.Count))
            {
                var h = reg.Get(grp.ModuleKey);
                // Check every copy against the same rule as the Delete button, then remove the allowed ones in one go.
                var blocked = await DeleteGuard.WhyNotManyAsync(db, reg, h, grp.Remove);
                foreach (var reason in blocked.Values) skipped[reason] = skipped.GetValueOrDefault(reason) + 1;
                var allowed = grp.Remove.Where(id => !blocked.ContainsKey(id)).ToList();
                var n = await h.DeleteManyAsync(db, allowed);
                foreach (var chunk in allowed.Chunk(400)) await db.Attachments.Where(a => chunk.Contains(a.RecordId)).ExecuteDeleteAsync();
                removed += n; kept++;
                if (n > 0)
                {
                    db.Log("Cleanup", $"Removed {n} {(grp.Tier == "exact" ? "identical" : "same-except-number")} copies of {grp.ModuleTitle}: {grp.Title} (one copy kept; backup {backup.Name})",
                        h.Def.EntityType.Name, grp.Keep);
                    await db.SaveChangesAsync();
                }
            }
            return Results.Ok(new
            {
                backup = backup.Name, removed, groupsCleaned = kept, changedSinceScan = changed,
                skipped = skipped.Select(s => new { reason = s.Key, count = s.Value }),
            });
        });
    }
}

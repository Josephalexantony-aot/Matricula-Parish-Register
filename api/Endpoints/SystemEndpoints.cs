using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;
using Cdms.Api.Modules;
using Cdms.Api.Security;
using Cdms.Api.Services;

namespace Cdms.Api.Endpoints;

public static class SystemEndpoints
{
    public static void MapSystem(this WebApplication app)
    {
        // ------------------------------------------------------------ dashboard: download a backup (open to everyone)
        // A fresh, consistent copy of the database taken now, streamed to the browser and then deleted (it does not fill
        // the backups folder; the daily automatic backups carry on as before).
        app.MapGet("/api/backup/download", async (BackupService s, ParishDbContext db) =>
        {
            // the copy has no administrator password in it (see CopyForDownloadAsync)
            var temp = await s.CopyForDownloadAsync();
            try
            {
                db.Log("BackupDownloaded", "Backup downloaded from the top bar (without the administrator password)");
                await db.SaveChangesAsync();
            }
            catch { File.Delete(temp); throw; }
            var stream = new FileStream(temp, FileMode.Open, FileAccess.Read, FileShare.Delete, 81920, FileOptions.DeleteOnClose | FileOptions.Asynchronous);
            return Results.File(stream, "application/vnd.sqlite3", $"CDMS-backup-{DateTime.Now:yyyy-MM-dd-HHmm}.db");
        });

        // ------------------------------------------------------------ backups (administrator password)
        var b = app.MapGroup("/api/backups").RequireAuthorization(Policies.Admin);

        b.MapGet("", (BackupService s) => new { folder = s.Folder, items = s.List() });

        b.MapPost("", async (BackupService s, ParishDbContext db) =>
        {
            var info = await s.CreateAsync("manual");
            db.Log("Backup", $"Manual backup {info.Name}");
            await db.SaveChangesAsync();
            return Results.Ok(info);
        });

        b.MapGet("/{name}", (BackupService s, string name) =>
            BackupService.IsValidName(name) && File.Exists(s.PathOf(name))
                ? Results.File(s.PathOf(name), "application/vnd.sqlite3", name)
                : Results.NotFound());

        // Restore from an existing backup in the folder…
        b.MapPost("/{name}/restore", async (BackupService s, IServiceProvider sp, string name) =>
        {
            if (!BackupService.IsValidName(name) || !File.Exists(s.PathOf(name))) return Results.NotFound();
            var safety = await s.RestoreAsync(s.PathOf(name));
            await LogRestore(sp, $"Restored backup {name}; previous data saved as {safety.Name}");
            return Results.Ok(new { savedAs = safety.Name });
        });

        // …or from an uploaded file (e.g. a backup copied to a USB drive).
        b.MapPost("/restore-upload", async (BackupService s, IServiceProvider sp, IFormFile file) =>
        {
            var temp = Path.Combine(Path.GetTempPath(), $"cdms-upload-{Guid.NewGuid():N}.db");
            try
            {
                await using (var fs = File.Create(temp)) await file.CopyToAsync(fs);
                var problem = BackupService.Validate(temp);
                if (problem is not null) return Results.ValidationProblem(new Dictionary<string, string[]> { ["file"] = [problem] });
                var safety = await s.RestoreAsync(temp);
                await LogRestore(sp, $"Restored uploaded backup '{file.FileName}'; previous data saved as {safety.Name}");
                return Results.Ok(new { savedAs = safety.Name });
            }
            finally { File.Delete(temp); }
        }).DisableAntiforgery();

        // ------------------------------------------------------------ audit log (open to everyone; there is no sign-in)
        app.MapGet("/api/audit", async (ParishDbContext db, string? q, string? action, Guid? entityId, int page = 1, int pageSize = 50) =>
        {
            var query = db.AuditLog.AsNoTracking();
            if (entityId is not null) query = query.Where(a => a.EntityId == entityId);
            if (!string.IsNullOrWhiteSpace(action)) query = query.Where(a => a.Action == action);
            foreach (var w in SearchText.Tokens(q))   // every word typed must match
            {
                var like = SearchText.Pattern(w);
                query = query.Where(a => EF.Functions.Like(a.Summary ?? "", like, SearchText.Escape) || EF.Functions.Like(a.UserName ?? "", like, SearchText.Escape) || EF.Functions.Like(a.Entity ?? "", like, SearchText.Escape));
            }
            var total = await query.CountAsync();
            var items = await query.OrderByDescending(a => a.Id)
                .Skip((Math.Max(page, 1) - 1) * pageSize).Take(Math.Clamp(pageSize, 1, 200)).ToListAsync();
            return new { total, page, pageSize, items };
        });
    }

    /// <summary>After a restore the live database is a different file, so log into it with a fresh context.</summary>
    private static async Task LogRestore(IServiceProvider sp, string summary)
    {
        using var scope = sp.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ParishDbContext>();
        await db.Database.MigrateAsync(); // an older backup may need schema upgrades
        db.Log("Restore", summary);
        await db.SaveChangesAsync();
    }
}

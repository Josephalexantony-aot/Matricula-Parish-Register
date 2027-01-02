using Microsoft.Data.Sqlite;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;
using Cdms.Api.Import;
using Cdms.Api.Modules;
using Cdms.Api.Security;
using Cdms.Api.Services;

namespace Cdms.Api.Endpoints;

public static class SystemEndpoints
{
    /// <summary>The Home page's CDMS admin line, unless changed under Administrator → Settings (the version follows it).</summary>
    public const string DefaultAdminText = "CDMS Administrator | Fr. Sijo Kochumundanmalayil | 9947005704";

    public static void MapSystem(this WebApplication app)
    {
        // ------------------------------------------------------------ dashboard: download a backup (open to everyone)
        // A fresh, consistent copy of the database taken now, streamed to the browser and then deleted (it does not fill
        // the backups folder; the daily automatic backups carry on as before).
        // The program's version and whether the Home page shows the CDMS admin line (anyone may read this).
        app.MapGet("/api/about", async (ParishDbContext db) =>
        {
            var v = System.Reflection.Assembly.GetEntryAssembly()?.GetName().Version;
            var s = await db.Settings.AsNoTracking().Select(x => new { x.ShowCdmsAdmin, x.CdmsAdminText }).FirstOrDefaultAsync();
            return Results.Ok(new
            {
                version = v is null ? null : $"{v.Major}.{v.Minor}.{v.Build}",
                showCdmsAdmin = s?.ShowCdmsAdmin ?? true,
                cdmsAdminText = string.IsNullOrWhiteSpace(s?.CdmsAdminText) ? DefaultAdminText : s!.CdmsAdminText!.Trim(),
                defaultAdminText = DefaultAdminText,
            });
        });
        // Administrator → Settings (needs the administrator password, like Backups)
        app.MapPut("/api/admin/settings", async (ParishDbContext db, AdminSettingsInput input) =>
        {
            var s = await db.Settings.FirstOrDefaultAsync();
            if (s is null) { s = new ParishSettings(); db.Settings.Add(s); }
            s.ShowCdmsAdmin = input.ShowCdmsAdmin;
            if (input.CdmsAdminText is not null)   // not sent = unchanged; empty = back to the usual text
                s.CdmsAdminText = string.IsNullOrWhiteSpace(input.CdmsAdminText) || input.CdmsAdminText.Trim() == DefaultAdminText ? null : input.CdmsAdminText.Trim()[..Math.Min(200, input.CdmsAdminText.Trim().Length)];
            db.Log("AdminSettings", (input.ShowCdmsAdmin ? "CDMS admin line shown on the Home page" : "CDMS admin line hidden on the Home page") + (s.CdmsAdminText is { } t ? $": {t}" : ""));
            await db.SaveChangesAsync();
            return Results.Ok(new { showCdmsAdmin = s.ShowCdmsAdmin });
        }).RequireAuthorization(Policies.Admin);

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
            // named after the parish and the date, e.g. Backup-Purappuzha-02-01-2027.db
            var settings = await db.Settings.AsNoTracking().FirstOrDefaultAsync();
            var place = System.Text.RegularExpressions.Regex.Replace((settings?.Place ?? settings?.ParishName ?? "").Trim(), @"[^A-Za-z0-9]+", "-").Trim('-');
            var name = $"Backup-{(place.Length > 0 ? place + "-" : "")}{DateTime.Now:dd-MM-yyyy}.db";
            return Results.File(stream, "application/vnd.sqlite3", name);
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
            var built = Path.Combine(Path.GetTempPath(), $"cdms-from-old-{Guid.NewGuid():N}.db");
            try
            {
                await using (var fs = File.Create(temp)) await file.CopyToAsync(fs);
                var problem = BackupService.Validate(temp);
                if (problem is null)
                {
                    // a CDMS backup (.db)
                    var safety = await s.RestoreAsync(temp);
                    await LogRestore(sp, $"Restored uploaded backup '{file.FileName}'; previous data saved as {safety.Name}");
                    return Results.Ok(new { savedAs = safety.Name });
                }
                if (!BackupService.IsOldSystemFile(temp))
                    return Results.ValidationProblem(new Dictionary<string, string[]> { ["file"] = ["This file is neither a CDMS backup (.db) nor the old system's database (parish.sl3)."] });

                // the old system's database (parish.sl3): imported into a new, empty CDMS database, which then replaces the current one
                ImportReport report;
                await using (var fresh = new ParishDbContext(DbSetup.Options(built)))
                {
                    await fresh.Database.MigrateAsync();
                    report = await new LegacyImporter(fresh).RunAsync(temp);
                }
                SqliteConnection.ClearAllPools();
                var saved = await s.RestoreAsync(built);
                var reportFile = Path.Combine(Path.GetDirectoryName(s.Folder)!, $"import-report-{DateTime.Now:yyyyMMdd-HHmmss}.json");
                await File.WriteAllTextAsync(reportFile, JsonSerializer.Serialize(report, new JsonSerializerOptions { WriteIndented = true }));
                await LogRestore(sp, $"Imported the old system's database '{file.FileName}' in place of the current records; previous data saved as {saved.Name}");
                return Results.Ok(new { savedAs = saved.Name, imported = true });
            }
            catch (InvalidOperationException ex) { return Results.ValidationProblem(new Dictionary<string, string[]> { ["file"] = [ex.Message] }); }
            finally { SqliteConnection.ClearAllPools(); File.Delete(temp); if (File.Exists(built)) File.Delete(built); }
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
                .Skip(Paging.Skip(page, pageSize)).Take(Paging.Size(pageSize)).ToListAsync();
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

public record AdminSettingsInput(bool ShowCdmsAdmin, string? CdmsAdminText = null);

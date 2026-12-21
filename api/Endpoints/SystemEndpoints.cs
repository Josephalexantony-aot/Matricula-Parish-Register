using Microsoft.EntityFrameworkCore;
using Matricula.Api.Data;
using Matricula.Api.Modules;
using Matricula.Api.Security;
using Matricula.Api.Services;

namespace Matricula.Api.Endpoints;

public static class SystemEndpoints
{
    public static void MapSystem(this WebApplication app)
    {
        // ------------------------------------------------------------ backups (admin)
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
            var temp = Path.Combine(Path.GetTempPath(), $"matricula-upload-{Guid.NewGuid():N}.db");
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

        // ------------------------------------------------------------ audit log (admin)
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
        }).RequireAuthorization(Policies.Admin);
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

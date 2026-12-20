using Microsoft.EntityFrameworkCore;
using ParishNext.Api.Data;
using ParishNext.Api.Modules;
using ParishNext.Api.Security;

namespace ParishNext.Api.Endpoints;

public record SettingsInput(
    string ParishName, string? ChurchName, string? Place, string? Address, string? Forane, string? Diocese, string? Rite,
    string? Phone, string? Email, string? VicarName, string? AssistantVicarName,
    bool PrintLetterhead, int LetterheadTopMarginMm, bool CertificateBorder);

public static class ApiEndpoints
{
    public static void MapApi(this WebApplication app)
    {
        var api = app.MapGroup("/api");

        // ------------------------------------------------------------ dashboard
        api.MapGet("/stats", async (ParishDbContext db, ModuleRegistry reg) =>
        {
            // Record counts and latest entries for every register (whatever registers are installed).
            var registers = new List<object>();
            var recent = new List<(DateOnly? Date, object Item)>();
            var today = DateOnly.FromDateTime(DateTime.Today);
            foreach (var def in reg.All.Where(d => d.Menu == "Registers"))
            {
                var h = reg.Get(def.Key);
                var list = await h.ListAsync(db, new ListQuery(null, 1, 4, null, null, []));
                var total = (int)list.GetType().GetProperty("total")!.GetValue(list)!;
                registers.Add(new { def.Key, def.Title, total });
                // The default sort of a register is its sacrament date (newest first).
                foreach (var row in (IEnumerable<Dictionary<string, object?>>)list.GetType().GetProperty("items")!.GetValue(list)!)
                {
                    var date = row.GetValueOrDefault(def.DefaultSort) as DateOnly?;
                    if (date is null || date > today) continue;
                    recent.Add((date, new { module = def.Key, moduleTitle = def.Title, id = row["id"], title = row["_title"], date }));
                }
            }

            // Members by age group (current members with a known date of birth).
            var births = await db.Parishioners.AsNoTracking().Where(p => p.Status == PersonStatus.Active && p.DateOfBirth != null)
                .Select(p => p.DateOfBirth!.Value).ToListAsync();
            int Age(DateOnly d) => today.Year - d.Year - (today < d.AddYears(today.Year - d.Year) ? 1 : 0);
            var ages = births.Select(Age).ToList();

            var wardFamilies = await db.Wards.AsNoTracking()
                .Select(w => new { w.Id, w.WardNo, w.Name, families = db.Families.Count(f => f.WardId == w.Id && f.Status == FamilyStatus.Active) })
                .OrderByDescending(w => w.families).ThenBy(w => w.WardNo).ToListAsync();

            // Records flagged by the import that still need a human decision.
            var lastImport = await db.ImportRuns.AsNoTracking().OrderByDescending(r => r.RunAt).Select(r => r.ReportJson).FirstOrDefaultAsync();
            var toReview = 0;
            if (lastImport is not null)
                using (var doc = System.Text.Json.JsonDocument.Parse(lastImport))
                    if (doc.RootElement.TryGetProperty("Issues", out var issues)) toReview = issues.GetArrayLength();

            var yearStart = new DateOnly(today.Year, 1, 1);
            var wardUnits = 0;
            if (reg.TryGet("wardUnits", out var wu))
            {
                var l = await wu.ListAsync(db, new ListQuery(null, 1, 1, null, null, []));
                wardUnits = (int)l.GetType().GetProperty("total")!.GetValue(l)!;
            }

            return new
            {
                families = await db.Families.CountAsync(f => f.Status == FamilyStatus.Active),
                parishioners = await db.Parishioners.CountAsync(p => p.Status == PersonStatus.Active),
                members = new { adults = ages.Count(a => a >= 18), youth = ages.Count(a => a is >= 13 and < 18), children = ages.Count(a => a < 13), unknownAge = await db.Parishioners.CountAsync(p => p.Status == PersonStatus.Active && p.DateOfBirth == null) },
                wardFamilies,
                recentEntries = recent.OrderByDescending(r => r.Date).Take(8).Select(r => r.Item),
                toReview,
                wards = await db.Wards.CountAsync(),
                wardUnits,
                certificates = await db.Certificates.CountAsync(),
                certificatesThisYear = await db.Certificates.CountAsync(c => c.IssueDate >= yearStart),
                settingsComplete = await db.Settings.AnyAsync(s => s.ParishName != ""),
                registers,
                recentCertificates = await db.Certificates.AsNoTracking()
                    .OrderByDescending(c => c.SerialNo).Take(6)
                    .Select(c => new { c.Id, c.SerialNo, c.TypeKey, c.CertificateType, c.Name, c.HouseName, c.IssueDate, c.SourceId })
                    .ToListAsync(),
            };
        });

        // ------------------------------------------------------------ parish settings
        api.MapGet("/settings", async (ParishDbContext db) =>
            await db.Settings.AsNoTracking().FirstOrDefaultAsync() ?? new ParishSettings());

        api.MapPut("/settings", async (ParishDbContext db, SettingsInput input) =>
        {
            var errors = new Dictionary<string, string[]>();
            if (string.IsNullOrWhiteSpace(input.ParishName)) errors["parishName"] = ["Parish name is required."];
            if (input.LetterheadTopMarginMm is < 0 or > 150) errors["letterheadTopMarginMm"] = ["Enter a value between 0 and 150 mm."];
            if (errors.Count > 0) return Results.ValidationProblem(errors);
            var s = await db.Settings.FirstOrDefaultAsync();
            if (s is null) { s = new ParishSettings(); db.Settings.Add(s); }
            s.ParishName = input.ParishName.Trim();
            s.ChurchName = Clean(input.ChurchName); s.Place = Clean(input.Place); s.Address = Clean(input.Address);
            s.Forane = Clean(input.Forane); s.Diocese = Clean(input.Diocese); s.Rite = Clean(input.Rite);
            s.Phone = Clean(input.Phone); s.Email = Clean(input.Email);
            s.VicarName = Clean(input.VicarName); s.AssistantVicarName = Clean(input.AssistantVicarName);
            s.PrintLetterhead = input.PrintLetterhead; s.LetterheadTopMarginMm = input.LetterheadTopMarginMm;
            s.CertificateBorder = input.CertificateBorder;
            db.Log("SettingsChanged", "Parish settings updated");
            await db.SaveChangesAsync();
            return Results.Ok(s);
        }).RequireAuthorization(Policies.Admin);

        api.MapGet("/wards", async (ParishDbContext db) =>
            await db.Wards.AsNoTracking().OrderBy(w => w.WardNo).Select(w => new { w.Id, w.WardNo, w.Name }).ToListAsync());

        api.MapParish();

        // ------------------------------------------------------------ import report
        api.MapGet("/import/latest", async (ParishDbContext db) =>
        {
            var run = await db.ImportRuns.AsNoTracking().OrderByDescending(r => r.RunAt).FirstOrDefaultAsync();
            return run is null ? Results.NoContent() : Results.Text(run.ReportJson, "application/json");
        }).RequireAuthorization(Policies.Admin);
    }

    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}

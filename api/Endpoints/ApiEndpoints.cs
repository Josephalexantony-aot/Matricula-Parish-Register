using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;
using Cdms.Api.Import;
using Cdms.Api.Modules;
using Cdms.Api.Security;

namespace Cdms.Api.Endpoints;

public record SettingsInput(
    string? ParishName, string? ChurchName, string? Place, string? Address, string? Forane, string? Diocese, string? Rite,
    string? Phone, string? Email, string? VicarName, string? AssistantVicarName,
    bool PrintLetterhead, int LetterheadTopMarginMm, bool CertificateBorder, long? LegacyParishId = null);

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

            // Records flagged by the import that still need a human decision: a finding is reviewed once its record was removed
            // (e.g. by the data clean-up) or edited after the import.
            var lastImport = await db.ImportRuns.AsNoTracking().OrderByDescending(r => r.RunAt).Select(r => r.ReportJson).FirstOrDefaultAsync();
            int toReview = 0, reviewedIssues = 0;
            if (lastImport is not null)
            {
                var node = System.Text.Json.Nodes.JsonNode.Parse(lastImport);
                if (node?["Issues"] is System.Text.Json.Nodes.JsonArray arr)
                {
                    var finished = node["FinishedAt"]?.GetValue<DateTime>() ?? DateTime.UtcNow;
                    var flags = await ImportFindings.StillOpenAsync(db, arr.Select(i => (i?["Table"]?.GetValue<string>() ?? "", (long?)i?["LegacyId"]?.GetValue<long>())).ToList(), finished);
                    toReview = flags.Count(f => f); reviewedIssues = flags.Length - toReview;
                }
            }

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
                toReview, reviewedIssues,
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
            // The parish name is no longer typed on the page (24 Dec 2026): it follows "Parish" (or the church name).
            if (string.IsNullOrWhiteSpace(input.Place) && string.IsNullOrWhiteSpace(input.ChurchName)) errors["place"] = ["Enter the parish (or the church name)."];
            if (input.LetterheadTopMarginMm is < 0 or > 150) errors["letterheadTopMarginMm"] = ["Enter a value between 0 and 150 mm."];
            if (errors.Count > 0) return Results.ValidationProblem(errors);
            var s = await db.Settings.FirstOrDefaultAsync();
            if (s is null) { s = new ParishSettings(); db.Settings.Add(s); }
            s.ParishName = Clean(input.Place) ?? Clean(input.ChurchName) ?? s.ParishName;
            s.ChurchName = Clean(input.ChurchName); s.Place = Clean(input.Place); s.Address = Clean(input.Address);
            s.Forane = Clean(input.Forane); s.Diocese = Clean(input.Diocese); s.Rite = Clean(input.Rite);
            s.Phone = Clean(input.Phone); s.Email = Clean(input.Email);
            s.LegacyParishId = input.LegacyParishId;   // the parish ID (from the old system, or entered here)
            s.VicarName = Clean(input.VicarName); s.AssistantVicarName = Clean(input.AssistantVicarName);
            s.PrintLetterhead = input.PrintLetterhead; s.LetterheadTopMarginMm = input.LetterheadTopMarginMm;
            s.CertificateBorder = input.CertificateBorder;
            db.Log("SettingsChanged", "Parish settings updated");
            await db.SaveChangesAsync();
            return Results.Ok(s);
        });

        api.MapGet("/wards", async (ParishDbContext db) =>
            await db.Wards.AsNoTracking().OrderBy(w => w.WardNo).Select(w => new { w.Id, w.WardNo, w.Name }).ToListAsync());

        api.MapParish();

        // ------------------------------------------------------------ import report
        api.MapGet("/import/latest", async (ParishDbContext db) =>
        {
            var run = await db.ImportRuns.AsNoTracking().OrderByDescending(r => r.RunAt).FirstOrDefaultAsync();
            if (run is null) return Results.NoContent();
            // The report as it was written, plus which findings still need attention now ("Open") and how many do ("OpenIssues").
            var node = System.Text.Json.Nodes.JsonNode.Parse(run.ReportJson)!;
            if (node["Issues"] is System.Text.Json.Nodes.JsonArray arr)
            {
                var finished = node["FinishedAt"]?.GetValue<DateTime>() ?? DateTime.UtcNow;
                var flags = await ImportFindings.StillOpenAsync(db, arr.Select(i => (i?["Table"]?.GetValue<string>() ?? "", (long?)i?["LegacyId"]?.GetValue<long>())).ToList(), finished);
                for (var k = 0; k < arr.Count; k++) if (arr[k] is System.Text.Json.Nodes.JsonObject o) o["Open"] = flags[k];
                node["OpenIssues"] = flags.Count(f => f);
            }
            return Results.Text(node.ToJsonString(), "application/json");
        });
    }

    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}

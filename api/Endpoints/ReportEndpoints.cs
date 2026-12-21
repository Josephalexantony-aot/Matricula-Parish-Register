using Microsoft.EntityFrameworkCore;
using Matricula.Api.Data;
using Matricula.Api.Modules;

namespace Matricula.Api.Endpoints;

public static class ReportEndpoints
{
    public static void MapReports(this WebApplication app)
    {
        // The old "Reports" page: counts of families, members and every register, optionally for a date range.
        // Register counts are entries whose own date (baptism date, marriage date, …) falls in the range; entries that
        // have no date are counted only when no range is given, and are always reported separately.
        app.MapGet("/api/reports/summary", async (ParishDbContext db, ModuleRegistry reg, DateOnly? from, DateOnly? to) =>
        {
            static async Task<int> Total(IModuleHandler h, ParishDbContext db, Dictionary<string, string> filters)
            {
                var list = await h.ListAsync(db, new ListQuery(null, 1, 1, null, null, filters));
                return (int)list.GetType().GetProperty("total")!.GetValue(list)!;
            }
            var ranged = from is not null || to is not null;

            var people = new List<object>
            {
                Row("families", "No. of Families", await db.Families.CountAsync(f => f.Status == FamilyStatus.Active), "/families", "Current families"),
                Row("members", "No. of Members", await db.Parishioners.CountAsync(p => p.Status == PersonStatus.Active), "/parishioners?status=Active", "Current members"),
                Row("transferredFamilies", "No. of Transferred Families", await db.Families.CountAsync(f => f.Status == FamilyStatus.TransferredOut), "/families?status=TransferredOut", null),
                Row("transferredMembers", "No. of Transferred Members", await db.Parishioners.CountAsync(p => p.Status == PersonStatus.TransferredOut), "/parishioners?status=TransferredOut", "Already moved away"),
                Row("toTransfer", "Members to be Transferred", await db.Parishioners.CountAsync(p => p.Status == PersonStatus.ToTransfer), "/parishioners?status=ToTransfer", "Marked for transfer, not yet moved"),
                Row("deceased", "Deceased Members", await db.Parishioners.CountAsync(p => p.Status == PersonStatus.Deceased), "/parishioners?status=Deceased", null),
            };
            if (reg.TryGet("religiousMembers", out var rel))
                people.Add(Row("religious", "No. of Religious Members", await Total(rel, db, []), "/m/religiousMembers", null));

            // Old wording, old order (the old page had no Initiation / Family Tomb lines; they are added at the end).
            string[] order = ["baptisms", "confirmations", "communions", "betrothals", "marriages", "deaths", "transfers", "initiations", "tombs"];
            var labels = new Dictionary<string, string>
            {
                ["baptisms"] = "Baptisms", ["confirmations"] = "Confirmations", ["communions"] = "Holy Communions", ["betrothals"] = "Betrothals",
                ["marriages"] = "Marriages", ["deaths"] = "Deaths", ["transfers"] = "Transfer Registered",
                ["initiations"] = "Christian Initiations", ["tombs"] = "Family Tombs",
            };
            var registers = new List<object>();
            foreach (var key in order)
            {
                if (!reg.TryGet(key, out var h)) continue;
                var dateKey = h.Def.DefaultSort;
                var total = await Total(h, db, []);
                // dates before 1800 are not valid dates in this system
                var dated = await Total(h, db, new() { [dateKey + "From"] = "1800-01-01", [dateKey + "To"] = "2200-12-31" });
                var inRange = total;
                if (ranged)
                {
                    var f = new Dictionary<string, string>();
                    if (from is not null) f[dateKey + "From"] = from.Value.ToString("yyyy-MM-dd");
                    if (to is not null) f[dateKey + "To"] = to.Value.ToString("yyyy-MM-dd");
                    inRange = await Total(h, db, f);
                }
                registers.Add(new { key, label = labels[key], title = h.Def.Title, value = inRange, total, undated = total - dated, link = $"/m/{key}" });
            }
            return new { from, to, ranged, people, registers };

            static object Row(string key, string label, int value, string link, string? note) => new { key, label, value, link, note };
        });

        // Families with their ward, for printed / downloaded lists (e.g. a ward collection sheet).
        // wardIds: comma-separated ward ids (empty = all wards); status: "Active" (default), "all", or a family status.
        app.MapGet("/api/reports/families", async (ParishDbContext db, string? wardIds, string? status, bool noWard = true) =>
        {
            var query = db.Families.AsNoTracking();
            var st = string.IsNullOrWhiteSpace(status) ? FamilyStatus.Active : status;
            if (!st.Equals("all", StringComparison.OrdinalIgnoreCase)) query = query.Where(f => f.Status == st);

            var ids = (wardIds ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Select(s => Guid.TryParse(s, out var g) ? g : (Guid?)null).OfType<Guid>().ToList();
            if (ids.Count > 0)
                query = noWard ? query.Where(f => f.WardId == null || ids.Contains(f.WardId.Value)) : query.Where(f => f.WardId != null && ids.Contains(f.WardId.Value));

            var rows = await query
                .Select(f => new
                {
                    f.Id, f.FamilyNo, f.Name, f.NameMalayalam, f.HeadPerson, f.HouseNo, f.Place, f.Phone, f.Address, f.Status,
                    wardId = f.WardId,
                    wardNo = f.Ward == null ? (int?)null : f.Ward.WardNo,
                    wardName = f.Ward == null ? null : f.Ward.Name,
                    members = f.Members.Count(m => m.Status == PersonStatus.Active),
                })
                .ToListAsync();
            // Ordered by ward, then family number (families without a number last), then name.
            return rows.OrderBy(r => r.wardNo ?? int.MaxValue).ThenBy(r => r.FamilyNo ?? int.MaxValue).ThenBy(r => r.Name, StringComparer.CurrentCultureIgnoreCase);
        });
    }
}

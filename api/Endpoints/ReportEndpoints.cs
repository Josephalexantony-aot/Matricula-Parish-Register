using Microsoft.EntityFrameworkCore;
using ParishNext.Api.Data;

namespace ParishNext.Api.Endpoints;

public static class ReportEndpoints
{
    public static void MapReports(this WebApplication app)
    {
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

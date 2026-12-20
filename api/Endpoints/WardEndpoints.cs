using Microsoft.EntityFrameworkCore;
using ParishNext.Api.Data;
using ParishNext.Api.Modules;
using ParishNext.Api.Security;

namespace ParishNext.Api.Endpoints;

public record ApplyFeastInput(Guid[] WardIds);

public static class WardEndpoints
{
    public static void MapWards(this WebApplication app)
    {
        // Suggested feast days for wards that have none yet (named after a saint with a well-known feast).
        app.MapGet("/api/wards/feast-suggestions", async (ParishDbContext db) =>
        {
            var wards = await db.Wards.AsNoTracking().OrderBy(w => w.WardNo).ToListAsync();
            return wards.Where(w => string.IsNullOrWhiteSpace(w.FeastDay))
                .Select(w => (w, s: FeastDays.Suggest(w.Name)))
                .Where(x => x.s is not null)
                .Select(x => new { x.w.Id, x.w.WardNo, x.w.Name, feastDay = FeastDays.Format(x.s!.Value.Month, x.s.Value.Day), saint = x.s.Value.Saint });
        });

        // Applies the suggestions the user ticked — only to wards that still have no feast day.
        app.MapPost("/api/wards/feast-suggestions/apply", async (ParishDbContext db, ApplyFeastInput input) =>
        {
            var ids = input.WardIds ?? [];
            var wards = await db.Wards.Where(w => ids.Contains(w.Id)).ToListAsync();
            var applied = 0;
            foreach (var w in wards.Where(w => string.IsNullOrWhiteSpace(w.FeastDay)))
                if (FeastDays.Suggest(w.Name) is { } s) { w.FeastDay = FeastDays.Format(s.Month, s.Day); applied++; }
            await db.SaveChangesAsync(); // audited per ward
            return Results.Ok(new { applied });
        }).RequireAuthorization(Policies.Admin);
    }
}

using Microsoft.EntityFrameworkCore;
using Matricula.Api.Data;
using Matricula.Api.Modules;
using Matricula.Api.Security;

namespace Matricula.Api.Endpoints;

/// <summary>Data-quality checks for administrators. Nothing is changed automatically: the screen links to the records to fix.</summary>
public static class ReviewEndpoints
{
    private sealed class DupRow
    {
        public Guid PersonId { get; set; }
        public int Entries { get; set; }
    }

    public static void MapReview(this WebApplication app)
    {
        // Members who appear more than once in the same register (as the same party).
        app.MapGet("/api/review/duplicates", async (ParishDbContext db, ModuleRegistry reg) =>
        {
            var groups = new List<object>();
            foreach (var def in reg.All.Where(d => d.Menu == "Registers"))
            {
                var entity = db.Model.FindEntityType(def.EntityType);
                var table = entity?.GetTableName();
                if (entity is null || table is null) continue;
                var h = reg.Get(def.Key);
                foreach (var f in def.Fields.Where(f => f.Type == FieldType.Reference && f.Ref == "parishioners"))
                {
                    var column = entity.FindProperty(char.ToUpperInvariant(f.Key[0]) + f.Key[1..])?.GetColumnName();
                    if (column is null) continue;
                    // Identifiers come from the EF model, never from user input (nothing here is user-supplied).
#pragma warning disable EF1002
                    var rows = await db.Database
                        .SqlQueryRaw<DupRow>($"SELECT \"{column}\" AS \"PersonId\", COUNT(*) AS \"Entries\" FROM \"{table}\" WHERE \"{column}\" IS NOT NULL GROUP BY \"{column}\" HAVING COUNT(*) > 1")
                        .ToListAsync();
#pragma warning restore EF1002
                    if (rows.Count == 0) continue;
                    var ids = rows.Select(r => r.PersonId).ToList();
                    var people = await db.Parishioners.AsNoTracking().Where(p => ids.Contains(p.Id))
                        .Select(p => new { p.Id, p.Name, p.FamilyId }).ToDictionaryAsync(p => p.Id);
                    foreach (var row in rows)
                    {
                        var list = await h.ListAsync(db, new ListQuery(null, 1, 20, null, null, new() { [f.Key] = row.PersonId.ToString() }));
                        var entries = ((IEnumerable<Dictionary<string, object?>>)list.GetType().GetProperty("items")!.GetValue(list)!)
                            .Select(e => new
                            {
                                id = e["id"],
                                title = e.GetValueOrDefault("_title"),
                                registrationNo = e.GetValueOrDefault("registrationNo"),
                                date = e.GetValueOrDefault(def.DefaultSort),
                            }).ToList();
                        people.TryGetValue(row.PersonId, out var person);
                        groups.Add(new
                        {
                            module = def.Key, moduleTitle = def.Title, role = f.Label,
                            person = new { id = row.PersonId, name = person?.Name ?? "(unknown member)", familyId = person?.FamilyId },
                            entries,
                        });
                    }
                }
            }
            return groups;
        }).RequireAuthorization(Policies.Admin);
    }
}

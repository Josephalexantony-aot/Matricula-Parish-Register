using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using System.Text.Json;
using Matricula.Api.Certificates;
using Matricula.Api.Data;
using Matricula.Api.Modules;
using Matricula.Api.Security;

namespace Matricula.Api.Endpoints;

public static class ModuleEndpoints
{
    private static readonly HashSet<string> Reserved = new(StringComparer.OrdinalIgnoreCase) { "q", "page", "pageSize", "sort", "desc", "nameOnly" };

    public static void MapModules(this WebApplication app)
    {
        // Module definitions for the web app: menu, list columns, forms, validation hints.
        app.MapGet("/api/meta", (ModuleRegistry reg, ClaimsPrincipal user) =>
        {
            var canEdit = user.IsInRole(Roles.Admin) || user.IsInRole(Roles.Clerk);
            var isAdmin = user.IsInRole(Roles.Admin);
            return new
            {
                menus = MenuOrder,
                modules = reg.All.Select(d => new
                {
                    d.Key, d.Title, d.Singular, d.Menu, d.Icon, d.Description, d.TitleField, d.SubtitleField,
                    d.DefaultSort, d.DefaultSortDesc, d.HiddenInMenu, d.CustomRoute,
                    certificates = CertificateTypes.ForModule(d.Key).Select(t => new { t.Key, t.Name, t.Parties }),
                    canCreate = canEdit && d.AllowCreate,
                    canEdit,
                    canDelete = isAdmin && d.AllowDelete,
                    fields = d.Fields.Select(f => new
                    {
                        f.Key, f.Label, type = f.Type.ToString(), f.Required, f.Options, f.AllowOther, f.List, f.Search,
                        f.Filter, f.Section, f.Ref, f.MaxLength, f.Help, f.NotFuture, f.ReadOnly, f.Wide, f.Malayalam,
                    }),
                }),
            };
        });

        var m = app.MapGroup("/api/m/{module}");

        m.MapGet("", async (string module, ModuleRegistry reg, ParishDbContext db, HttpRequest req, string? q, int page = 1, int pageSize = 25, string? sort = null, bool? desc = null, bool nameOnly = false) =>
        {
            if (!reg.TryGet(module, out var h)) return Results.NotFound();
            var filters = req.Query.Where(kv => !Reserved.Contains(kv.Key)).ToDictionary(kv => kv.Key, kv => kv.Value.ToString());
            return Results.Ok(await h.ListAsync(db, new ListQuery(q, page, pageSize, sort, desc, filters, nameOnly)));
        });

        m.MapGet("/lookup", async (string module, ModuleRegistry reg, ParishDbContext db, string? q, int take = 20) =>
            reg.TryGet(module, out var h) ? Results.Ok(await h.LookupAsync(db, q, take)) : Results.NotFound());

        m.MapGet("/{id:guid}", async (string module, Guid id, ModuleRegistry reg, ParishDbContext db) =>
        {
            if (!reg.TryGet(module, out var h)) return Results.NotFound();
            var r = await h.GetAsync(db, id);
            return r is null ? Results.NotFound() : Results.Ok(r);
        });

        m.MapPost("", async (string module, ModuleRegistry reg, ParishDbContext db, JsonElement body) =>
        {
            if (!reg.TryGet(module, out var h) || !h.Def.AllowCreate) return Results.NotFound();
            var (id, errors, notes) = await h.SaveAsync(db, null, body);
            return errors.Count > 0 ? Results.ValidationProblem(errors) : Results.Created($"/api/m/{module}/{id}", new { id, notes });
        }).RequireAuthorization(Policies.CanEdit);

        m.MapPut("/{id:guid}", async (string module, Guid id, ModuleRegistry reg, ParishDbContext db, JsonElement body) =>
        {
            if (!reg.TryGet(module, out var h)) return Results.NotFound();
            var (savedId, errors, notes) = await h.SaveAsync(db, id, body);
            if (errors.ContainsKey("id")) return Results.NotFound();
            return errors.Count > 0 ? Results.ValidationProblem(errors) : Results.Ok(new { id = savedId, notes });
        }).RequireAuthorization(Policies.CanEdit);

        m.MapDelete("/{id:guid}", async (string module, Guid id, ModuleRegistry reg, ParishDbContext db) =>
        {
            if (!reg.TryGet(module, out var h) || !h.Def.AllowDelete) return Results.NotFound();
            // A record that a certificate was issued from must stay, so the certificate can always be reprinted.
            var certs = await db.Certificates.CountAsync(c => c.SourceId == id || c.ParishionerId == id || c.FamilyId == id);
            if (certs > 0)
                return Results.Problem($"{certs} certificate(s) were issued from or for this {h.Def.Singular.ToLowerInvariant()}, so it cannot be deleted. Correct it instead.", statusCode: 409);
            // Never leave other records pointing at nothing: refuse while anything still links to this record
            // (e.g. families in a ward), and say what, so the user can move those first.
            var inUse = new List<string>();
            foreach (var other in reg.All)
                foreach (var f in other.Fields.Where(f => f.Type == FieldType.Reference && f.Ref == h.Def.Key))
                {
                    var list = await reg.Get(other.Key).ListAsync(db, new ListQuery(null, 1, 1, null, null, new() { [f.Key] = id.ToString() }));
                    var n = (int)list.GetType().GetProperty("total")!.GetValue(list)!;
                    if (n > 0) inUse.Add($"{n} {(n == 1 ? other.Singular.ToLowerInvariant() : other.Title.ToLowerInvariant())}");
                }
            if (inUse.Count > 0)
                return Results.Problem($"This {h.Def.Singular.ToLowerInvariant()} is still used by {string.Join(", ", inUse)}. Move or change those first, then delete it.", statusCode: 409);
            if (!await h.DeleteAsync(db, id)) return Results.NotFound();
            // Photos and scans belong to the record.
            await db.Attachments.Where(a => a.RecordId == id).ExecuteDeleteAsync();
            return Results.NoContent();
        }).RequireAuthorization(Policies.Admin);
    }

    /// <summary>Menu groups in the order of the old system's main menu.</summary>
    public static readonly string[] MenuOrder = ["Parish", "Registers", "Institutions", "Activities", "Informations", "Administration", "Accounts"];
}

using System.Globalization;
using System.Linq.Expressions;
using System.Reflection;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;

namespace Cdms.Api.Modules;

/// <param name="NameOnly">Search only the record's own name (title and subtitle, e.g. the person and house) — not parents, godparents, places and the like.</param>
public record ListQuery(string? Q, int Page, int PageSize, string? Sort, bool? Desc, Dictionary<string, string> Filters, bool NameOnly = false);

public interface IModuleHandler
{
    ModuleDef Def { get; }
    Task<object> ListAsync(ParishDbContext db, ListQuery q);
    Task<Dictionary<string, object?>?> GetAsync(ParishDbContext db, Guid id);
    Task<(Guid? Id, Dictionary<string, string[]> Errors, List<string> Notes)> SaveAsync(ParishDbContext db, Guid? id, JsonElement body);
    Task<bool> DeleteAsync(ParishDbContext db, Guid id);
    Task<Dictionary<Guid, string>> TitlesAsync(ParishDbContext db, IEnumerable<Guid> ids);
    /// <summary>Like <see cref="TitlesAsync"/> but the title field only, without the subtitle in brackets (e.g. the family name without the head).</summary>
    Task<Dictionary<Guid, string>> NamesAsync(ParishDbContext db, IEnumerable<Guid> ids);
    Task<object> LookupAsync(ParishDbContext db, string? q, int take = 20);
    /// <summary>For each of <paramref name="ids"/> that is referenced through <paramref name="fieldKey"/>, how many rows reference it.</summary>
    Task<Dictionary<Guid, int>> CountReferencesAsync(ParishDbContext db, string fieldKey, IReadOnlyCollection<Guid> ids);
    /// <summary>Deletes many rows at once (no per-row audit; the caller writes its own summary).</summary>
    Task<int> DeleteManyAsync(ParishDbContext db, IReadOnlyCollection<Guid> ids);
    /// <summary>Groups of entries that are copies of each other (see <see cref="CloneGroup"/>). Reads only; changes nothing.</summary>
    Task<List<CloneGroup>> FindCloneGroupsAsync(ParishDbContext db, HashSet<Guid> withCertificates, HashSet<Guid> withAttachments, HashSet<Guid> doomed);
}

/// <summary>Generic list/search/detail/create/update/delete for one module entity, driven by its <see cref="ModuleDef"/>.</summary>
public sealed class ModuleHandler<T>(ModuleDef def, ModuleRegistry registry) : IModuleHandler where T : Record, new()
{
    public ModuleDef Def { get; } = def;
    private static readonly NullabilityInfoContext Nullability = new();
    private readonly Dictionary<string, PropertyInfo> _props = def.Fields.ToDictionary(
        f => f.Key,
        f => typeof(T).GetProperty(Pascal(f.Key)) ?? throw new InvalidOperationException($"{typeof(T).Name} has no property for field '{f.Key}'"));

    // ------------------------------------------------------------------ list
    public async Task<object> ListAsync(ParishDbContext db, ListQuery q)
    {
        var query = db.Set<T>().AsNoTracking().AsQueryable();
        query = ApplySearch(query, q.Q, q.NameOnly);
        query = ApplyFilters(query, q.Filters);
        var total = await query.CountAsync();

        if (q.Sort is not null && Def.ExtraSorts?.TryGetValue(q.Sort, out var extra) == true)
            query = OrderByExpression(query, extra, q.Desc ?? false, Def.TitleField, Def.ExtraSortsLast?.GetValueOrDefault(q.Sort));
        else
        {
            var sortKey = q.Sort is not null && (_props.ContainsKey(q.Sort) || q.Sort is "createdAt" or "updatedAt") ? q.Sort : Def.DefaultSort;
            var desc = q.Desc ?? (q.Sort is null ? Def.DefaultSortDesc : false);
            query = OrderBy(query, sortKey, desc, q.Sort is null ? NameMatchRank(q.Q) : null);
        }

        var pageSize = Paging.Size(q.PageSize);   // 10 / 30 / 50 or "All"
        var rows = await query.Skip(Paging.Skip(q.Page, pageSize)).Take(pageSize).ToListAsync();
        var listFields = Def.Fields.Where(f => f.List || f.Key == Def.TitleField || f.Key == Def.SubtitleField || Def.ListData.Contains(f.Key)).ToArray();
        var items = rows.Select(r => ToDict(r, listFields)).ToList();
        await AddReferenceTitles(db, items, listFields);
        return new { total, page = q.Page, pageSize, items };
    }

    /// <summary>
    /// Every word typed must be found (in any searchable field), so "Rosamma Thomas" finds her whatever the word order, and
    /// each extra word narrows the list. Letter case is ignored; % and _ are ordinary characters.
    /// </summary>
    /// <summary>The string fields holding the record's own name (see <see cref="SearchText.OwnNameFields"/>), else its title and subtitle.</summary>
    private string[] OwnNameKeys() =>
        (SearchText.OwnNameFields.TryGetValue(Def.Key, out var k) ? k : new[] { Def.TitleField, Def.SubtitleField }.Where(x => x is not null).Cast<string>().ToArray())
        .Where(x => _props.TryGetValue(x, out var pi) && pi.PropertyType == typeof(string)).ToArray();

    private IQueryable<T> ApplySearch(IQueryable<T> query, string? text, bool nameOnly = false)
    {
        var tokens = SearchText.Tokens(text);
        if (tokens.Length == 0) return query;
        var p = Expression.Parameter(typeof(T), "x");
        var like = typeof(DbFunctionsExtensions).GetMethod(nameof(DbFunctionsExtensions.Like), [typeof(DbFunctions), typeof(string), typeof(string), typeof(string)])!;
        var ownNames = OwnNameKeys();
        Expression? all = null;
        foreach (var term in tokens)
        {
            Expression? any = null;
            foreach (var f in Def.Fields.Where(f => f.Search && (!nameOnly || ownNames.Contains(f.Key) || f.Key == "registrationNo" || _props[f.Key].PropertyType != typeof(string))))
            {
                var prop = Expression.Property(p, _props[f.Key]);
                Expression? test = null;
                var baseType = Nullable.GetUnderlyingType(prop.Type) ?? prop.Type;
                if (prop.Type == typeof(string))
                    test = Expression.Call(like, Expression.Constant(EF.Functions), Expression.Coalesce(prop, Expression.Constant("")),
                        Expression.Constant(SearchText.Pattern(term)), Expression.Constant(SearchText.Escape));
                else if ((baseType == typeof(int) || baseType == typeof(long)) && long.TryParse(term, out var n))
                    test = Expression.Equal(prop, Expression.Convert(Expression.Constant(System.Convert.ChangeType(n, baseType)), prop.Type));
                if (test is not null) any = any is null ? test : Expression.OrElse(any, test);
            }
            if (any is null) return query;               // nothing searchable
            all = all is null ? any : Expression.AndAlso(all, any);
        }
        return query.Where(Expression.Lambda<Func<T, bool>>(all!, p));
    }

    /// <summary>
    /// 0 for rows whose own name (title, or the title's subtitle such as the father's name) contains every word typed;
    /// 1 for rows that only matched through another field (a parent, a godparent, a place…). Used to list real name matches first.
    /// </summary>
    private Expression<Func<T, int>>? NameMatchRank(string? text)
    {
        var tokens = SearchText.Tokens(text);
        if (tokens.Length == 0) return null;
        var like = typeof(DbFunctionsExtensions).GetMethod(nameof(DbFunctionsExtensions.Like), [typeof(DbFunctions), typeof(string), typeof(string), typeof(string)])!;
        var p = Expression.Parameter(typeof(T), "x");
        Expression? all = null;
        foreach (var term in tokens)
        {
            Expression? any = null;
            foreach (var key in OwnNameKeys())
            {
                var test = Expression.Call(like, Expression.Constant(EF.Functions), Expression.Coalesce(Expression.Property(p, _props[key]), Expression.Constant("")),
                    Expression.Constant(SearchText.Pattern(term)), Expression.Constant(SearchText.Escape));
                any = any is null ? test : Expression.OrElse(any, test);
            }
            if (any is null) return null;
            all = all is null ? any : Expression.AndAlso(all, any);
        }
        return Expression.Lambda<Func<T, int>>(Expression.Condition(all!, Expression.Constant(0), Expression.Constant(1)), p);
    }

    /// <summary>Filters: exact match on a field ("ward=…"), or ranges with "dateOfBirthFrom" / "dateOfBirthTo".</summary>
    private IQueryable<T> ApplyFilters(IQueryable<T> query, Dictionary<string, string> filters)
    {
        foreach (var (rawKey, raw) in filters)
        {
            if (string.IsNullOrWhiteSpace(raw)) continue;
            var (key, op) = rawKey.EndsWith("From") && _props.ContainsKey(rawKey[..^4]) ? (rawKey[..^4], ">=")
                          : rawKey.EndsWith("To") && _props.ContainsKey(rawKey[..^2]) ? (rawKey[..^2], "<=")
                          : (rawKey, "==");
            if (!_props.TryGetValue(key, out var pi)) continue;
            var field = Def.Fields.First(f => f.Key == key);
            object? value;
            try { value = Convert(field, pi.PropertyType, raw.Trim(), out _); } catch { continue; }
            var p = Expression.Parameter(typeof(T), "x");
            var left = Expression.Property(p, pi);
            var right = Expression.Constant(value, pi.PropertyType);
            Expression body = op switch
            {
                ">=" => Expression.GreaterThanOrEqual(left, right),
                "<=" => Expression.LessThanOrEqual(left, right),
                _ => Expression.Equal(left, right),
            };
            query = query.Where(Expression.Lambda<Func<T, bool>>(body, p));
        }
        return query;
    }

    private static IQueryable<T> OrderBy(IQueryable<T> query, string key, bool desc, Expression<Func<T, int>>? first = null)
    {
        var p = Expression.Parameter(typeof(T), "x");
        var prop = Expression.Property(p, Pascal(key));
        var lambda = Expression.Lambda(prop, p);
        // With a search, rows matching by name come first (rank 0), then the chosen order applies within each group.
        var name = first is null ? (desc ? "OrderByDescending" : "OrderBy") : (desc ? "ThenByDescending" : "ThenBy");
        var method = typeof(Queryable).GetMethods().First(m => m.Name == name && m.GetParameters().Length == 2)
            .MakeGenericMethod(typeof(T), prop.Type);
        IQueryable<T> source = first is null ? query : query.OrderBy(first);
        var ordered = (IOrderedQueryable<T>)method.Invoke(null, [source, lambda])!;
        return ordered.ThenBy(x => x.Id);
    }

    /// <summary>Orders by a worked-out value (see <see cref="ModuleDef.ExtraSorts"/>), then by the title field.</summary>
    private static IQueryable<T> OrderByExpression(IQueryable<T> query, System.Linq.Expressions.LambdaExpression key, bool desc, string titleField,
        System.Linq.Expressions.LambdaExpression? last = null)
    {
        IOrderedQueryable<T> ordered;
        if (last is not null)
        {
            // rows the "last" test marks (e.g. no date of birth) go after the others in both directions
            var first = typeof(Queryable).GetMethods().First(m => m.Name == "OrderBy" && m.GetParameters().Length == 2).MakeGenericMethod(typeof(T), last.ReturnType);
            ordered = (IOrderedQueryable<T>)first.Invoke(null, [query, last])!;
            var then = typeof(Queryable).GetMethods().First(m => m.Name == (desc ? "ThenByDescending" : "ThenBy") && m.GetParameters().Length == 2)
                .MakeGenericMethod(typeof(T), key.ReturnType);
            ordered = (IOrderedQueryable<T>)then.Invoke(null, [ordered, key])!;
        }
        else
        {
            var method = typeof(Queryable).GetMethods().First(m => m.Name == (desc ? "OrderByDescending" : "OrderBy") && m.GetParameters().Length == 2)
                .MakeGenericMethod(typeof(T), key.ReturnType);
            ordered = (IOrderedQueryable<T>)method.Invoke(null, [query, key])!;
        }
        var p = Expression.Parameter(typeof(T), "x");
        var title = Expression.Property(p, Pascal(titleField));
        var thenBy = typeof(Queryable).GetMethods().First(m => m.Name == "ThenBy" && m.GetParameters().Length == 2)
            .MakeGenericMethod(typeof(T), title.Type);
        ordered = (IOrderedQueryable<T>)thenBy.Invoke(null, [ordered, Expression.Lambda(title, p)])!;
        return ordered.ThenBy(x => x.Id);
    }

    // ------------------------------------------------------------------ read
    public async Task<Dictionary<string, object?>?> GetAsync(ParishDbContext db, Guid id)
    {
        var r = await db.Set<T>().AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
        if (r is null) return null;
        var d = ToDict(r, Def.Fields);
        d["legacyId"] = r.LegacyId;
        d["createdAt"] = r.CreatedAt;
        d["updatedAt"] = r.UpdatedAt;
        await AddReferenceTitles(db, [d], Def.Fields);
        return d;
    }

    private Dictionary<string, object?> ToDict(T r, IEnumerable<FieldDef> fields)
    {
        var d = new Dictionary<string, object?> { ["id"] = r.Id };
        foreach (var f in fields) d[f.Key] = _props[f.Key].GetValue(r);
        d["_title"] = _props.TryGetValue(Def.TitleField, out var tp) ? tp.GetValue(r)?.ToString() : null;
        return d;
    }

    /// <summary>For Reference fields, adds "&lt;key&gt;Title" with the linked record's title so lists can show names, not ids.</summary>
    private async Task AddReferenceTitles(ParishDbContext db, List<Dictionary<string, object?>> items, IEnumerable<FieldDef> fields)
    {
        foreach (var f in fields.Where(f => f.Type == FieldType.Reference && f.Ref is not null))
        {
            var ids = items.Select(i => i[f.Key]).OfType<Guid>().Distinct().ToList();
            var titles = ids.Count == 0 ? [] : await registry.Get(f.Ref!).TitlesAsync(db, ids);
            var names = ids.Count == 0 ? [] : await registry.Get(f.Ref!).NamesAsync(db, ids);
            foreach (var i in items)
            {
                i[f.Key + "Title"] = i[f.Key] is Guid g && titles.TryGetValue(g, out var t) ? t : null;
                i[f.Key + "Name"] = i[f.Key] is Guid g2 && names.TryGetValue(g2, out var nm) ? nm : null;   // without the bracketed subtitle
            }
        }
    }

    public async Task<Dictionary<Guid, string>> TitlesAsync(ParishDbContext db, IEnumerable<Guid> ids)
    {
        var list = ids.ToList();
        var rows = await db.Set<T>().AsNoTracking().Where(x => list.Contains(x.Id)).ToListAsync();
        return rows.ToDictionary(r => r.Id, Title);
    }

    public async Task<Dictionary<Guid, string>> NamesAsync(ParishDbContext db, IEnumerable<Guid> ids)
    {
        var list = ids.ToList();
        var rows = await db.Set<T>().AsNoTracking().Where(x => list.Contains(x.Id)).ToListAsync();
        return rows.ToDictionary(r => r.Id, r => _props[Def.TitleField].GetValue(r)?.ToString() ?? "");
    }

    public async Task<object> LookupAsync(ParishDbContext db, string? q, int take = 20)
    {
        var query = ApplySearch(db.Set<T>().AsNoTracking(), q);
        var rows = await OrderBy(query, Def.TitleField, false, NameMatchRank(q)).Take(Math.Clamp(take, 1, 500)).ToListAsync();
        return rows.Select(r => new { id = r.Id, title = Title(r), subtitle = Def.SubtitleField is null ? null : _props[Def.SubtitleField].GetValue(r)?.ToString() });
    }

    private string Title(T r)
    {
        var t = _props[Def.TitleField].GetValue(r)?.ToString();
        var s = Def.SubtitleField is null ? null : _props[Def.SubtitleField].GetValue(r)?.ToString();
        return string.IsNullOrEmpty(s) ? t ?? "" : $"{t} ({s})";
    }

    // ------------------------------------------------------------------ write
    public async Task<(Guid? Id, Dictionary<string, string[]> Errors, List<string> Notes)> SaveAsync(ParishDbContext db, Guid? id, JsonElement body)
    {
        var isNew = id is null;
        T? entity = isNew ? new T() : await db.Set<T>().FirstOrDefaultAsync(x => x.Id == id);
        if (entity is null) return (null, new() { ["id"] = ["Record not found."] }, []);

        var ctx = new ModuleContext(db, isNew, []);
        foreach (var f in Def.Fields.Where(f => !f.ReadOnly))
        {
            if (!body.TryGetProperty(f.Key, out var el))
            {
                if (isNew && f.Required && !f.AutoOnNew) ctx.Error(f.Key, $"{f.Label} is required.");
                continue;
            }
            var pi = _props[f.Key];
            object? value;
            try
            {
                value = el.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined ? null
                      : Convert(f, pi.PropertyType, el.ValueKind == JsonValueKind.String ? el.GetString()! : el.GetRawText(), out var err);
                if (value is string s && f.MaxLength is int max && s.Length > max) ctx.Error(f.Key, $"{f.Label} can have at most {max} characters.");
            }
            catch (FormatException ex) { ctx.Error(f.Key, ex.Message); continue; }

            if (value is null && f.Required && !(isNew && f.AutoOnNew)) { ctx.Error(f.Key, $"{f.Label} is required."); continue; }
            if (value is string sv && f.Type == FieldType.Select && f.Options is not null && !f.AllowOther && !f.Options.Contains(sv))
                ctx.Error(f.Key, $"{f.Label}: choose one of the listed values.");
            if (value is DateOnly d && f.NotFuture && d > DateOnly.FromDateTime(DateTime.Today))
                ctx.Error(f.Key, $"{f.Label} cannot be in the future.");
            if (value is Guid g && f.Ref is not null && (await registry.Get(f.Ref).TitlesAsync(db, [g])).Count == 0)
                ctx.Error(f.Key, $"{f.Label}: the selected record does not exist.");

            if (value is null && pi.PropertyType == typeof(string) && Nullability.Create(pi).WriteState == NullabilityState.NotNull) value = "";
            if (value is null && pi.PropertyType.IsValueType && Nullable.GetUnderlyingType(pi.PropertyType) is null) value = Activator.CreateInstance(pi.PropertyType);
            pi.SetValue(entity, value);
        }

        if (ctx.Errors.Count == 0 && Def.Validate is not null) await Def.Validate(entity, ctx);
        if (ctx.Errors.Count > 0) return (null, ctx.Errors, []);
        if (Def.BeforeSave is not null) await Def.BeforeSave(entity, ctx);
        if (ctx.Errors.Count > 0) return (null, ctx.Errors, []);
        await MemberSync.ApplyAsync(entity, ctx);

        if (isNew) db.Set<T>().Add(entity);
        await db.SaveChangesAsync();
        // Certificates printed from this record (or from one the save also changed) list the corrected name and house.
        if (!isNew || ctx.Touched.Count > 0)
            await Cdms.Api.Endpoints.CertificateEndpoints.RefreshNamesAsync(db, registry, [entity.Id, .. ctx.Touched]);
        return (entity.Id, [], ctx.Notes);
    }

    public async Task<bool> DeleteAsync(ParishDbContext db, Guid id)
    {
        var entity = await db.Set<T>().FirstOrDefaultAsync(x => x.Id == id);
        if (entity is null) return false;
        db.Set<T>().Remove(entity);
        await db.SaveChangesAsync();
        return true;
    }

    public async Task<Dictionary<Guid, int>> CountReferencesAsync(ParishDbContext db, string fieldKey, IReadOnlyCollection<Guid> ids)
    {
        var name = Pascal(fieldKey);
        var result = new Dictionary<Guid, int>();
        foreach (var chunk in ids.Chunk(400))
        {
            var rows = await db.Set<T>().AsNoTracking().Where(x => chunk.Contains(EF.Property<Guid?>(x, name)!.Value))
                .GroupBy(x => EF.Property<Guid?>(x, name)!.Value).Select(g => new { Id = g.Key, N = g.Count() }).ToListAsync();
            foreach (var r in rows) result[r.Id] = r.N;
        }
        return result;
    }

    public async Task<int> DeleteManyAsync(ParishDbContext db, IReadOnlyCollection<Guid> ids)
    {
        var n = 0;
        foreach (var chunk in ids.Chunk(400))                    // SQLite allows about 999 parameters per statement
            n += await db.Set<T>().Where(x => chunk.Contains(x.Id)).ExecuteDeleteAsync();
        return n;
    }

    // ------------------------------------------------------------------ clones
    private static string Norm(object? v) => v switch
    {
        null => "",
        string t => t.Trim(),
        DateOnly d => d.ToString("yyyy-MM-dd"),
        IFormattable f => f.ToString(null, System.Globalization.CultureInfo.InvariantCulture) ?? "",
        _ => v.ToString()?.Trim() ?? "",
    };

    /// <summary>
    /// Finds copies: rows identical in every field (ignoring only the display order), then, among the rest, rows identical except
    /// for the registration number. Groups need at least three filled-in fields, so blank placeholder rows are never grouped.
    /// </summary>
    public async Task<List<CloneGroup>> FindCloneGroupsAsync(ParishDbContext db, HashSet<Guid> withCertificates, HashSet<Guid> withAttachments, HashSet<Guid> doomed)
    {
        var rows = await db.Set<T>().AsNoTracking().ToListAsync();
        // In the registers, each copy often links to its own copy of the member, so the links are not compared (every descriptive
        // field still is). For members, the family link is part of the comparison.
        var fields = Def.Fields.Where(f => f.Key != "sortOrder" && !(Def.Menu == "Registers" && f.Type == FieldType.Reference)).ToList();
        var refs = Def.Fields.Where(f => f.Type == FieldType.Reference).ToList();
        IEnumerable<Guid> Links(T r) => refs.Select(f => _props[f.Key].GetValue(r)).OfType<Guid>();
        string Sig(T r, bool withNumber) => string.Join('\u001f', fields.Where(f => withNumber || f.Key != "registrationNo").Select(f => Norm(_props[f.Key].GetValue(r))));
        int Filled(T r) => fields.Count(f => f.Key != "registrationNo" && Norm(_props[f.Key].GetValue(r)).Length > 0);
        var pool = rows.Where(r => Filled(r) >= 3).ToList();

        var result = new List<CloneGroup>();
        CloneGroup? Build(string tier, string sig, List<T> members)
        {
            var ordered = members
                .OrderByDescending(r => withCertificates.Contains(r.Id)).ThenByDescending(r => withAttachments.Contains(r.Id))
                // keep the copy that does not point at a member copy that is about to be removed, and prefer one linked to a real member
                .ThenBy(r => Links(r).Count(doomed.Contains)).ThenByDescending(r => Links(r).Count(l => !doomed.Contains(l)))
                .ThenBy(r => r.LegacyId ?? long.MaxValue).ThenBy(r => r.CreatedAt).ThenBy(r => r.Id).ToList();
            var keep = ordered[0];
            var others = ordered.Skip(1).ToList();
            var blocked = others.Where(r => withCertificates.Contains(r.Id) || withAttachments.Contains(r.Id)).Select(r => r.Id).ToList();
            var summary = fields.Where(f => f.Type != FieldType.Reference && f.Key != "registrationNo")
                .Select(f => (f.Label, Value: Norm(_props[f.Key].GetValue(keep)))).Where(x => x.Value.Length > 0).Take(7)
                .Select(x => new KeyValuePair<string, string>(x.Label, x.Value.Length > 60 ? x.Value[..57] + "..." : x.Value)).ToList();
            var hash = System.Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(sig)))[..16].ToLowerInvariant();
            return new CloneGroup(Def.Key, Def.Title, tier, $"{Def.Key}:{tier}:{hash}", members.Count, keep.Id,
                others.Select(r => r.Id).Except(blocked).ToList(), blocked, Title(keep), summary);
        }

        // 1. identical in every field
        var exact = pool.GroupBy(r => Sig(r, true)).Where(g => g.Count() > 1).ToList();
        foreach (var g in exact) result.Add(Build("exact", g.Key, g.ToList())!);

        // 2. identical except the registration number (the copies that are left after step 1 count once)
        var removedInExact = result.SelectMany(g => g.Remove.Concat(g.Blocked)).ToHashSet();
        var representatives = pool.Where(r => !removedInExact.Contains(r.Id)).ToList();
        foreach (var g in representatives.GroupBy(r => Sig(r, false)).Where(g => g.Count() > 1))
            if (g.Select(r => Sig(r, true)).Distinct().Count() > 1) result.Add(Build("sameExceptNumber", g.Key, g.ToList())!);
        return result;
    }

    // ------------------------------------------------------------------ conversion
    private static object? Convert(FieldDef f, Type target, string raw, out string? error)
    {
        error = null;
        var t = Nullable.GetUnderlyingType(target) ?? target;
        raw = raw.Trim();
        if (raw.Length == 0) return null;
        if (t == typeof(string))
        {
            if (f.Type == FieldType.Sex && raw is not ("M" or "F")) throw new FormatException($"{f.Label} must be Male or Female.");
            if (f.Type == FieldType.Email && !raw.Contains('@')) throw new FormatException($"{f.Label} is not a valid e-mail address.");
            return raw;
        }
        if (t == typeof(DateOnly))
            return DateOnly.TryParseExact(raw[..Math.Min(10, raw.Length)], "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d) && d.Year >= 1800
                ? d : throw new FormatException($"{f.Label} is not a valid date.");
        if (t == typeof(int))
            return int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var i) ? i : throw new FormatException($"{f.Label} must be a whole number.");
        if (t == typeof(long))
            return long.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var l) ? l : throw new FormatException($"{f.Label} must be a whole number.");
        if (t == typeof(decimal))
            return decimal.TryParse(raw, NumberStyles.Number, CultureInfo.InvariantCulture, out var m) ? m : throw new FormatException($"{f.Label} must be a number.");
        if (t == typeof(bool))
            return raw.ToLowerInvariant() switch { "true" or "1" or "yes" => true, "false" or "0" or "no" => false, _ => throw new FormatException($"{f.Label} must be yes or no.") };
        if (t == typeof(Guid))
            return Guid.TryParse(raw, out var g) ? g : throw new FormatException($"{f.Label} is not a valid selection.");
        if (t == typeof(TimeOnly))
            return TimeOnly.TryParse(raw, CultureInfo.InvariantCulture, out var tm) ? tm : throw new FormatException($"{f.Label} is not a valid time.");
        throw new InvalidOperationException($"Unsupported field type {t.Name}");
    }

    public static string Pascal(string key) => char.ToUpperInvariant(key[0]) + key[1..];
}

public sealed class ModuleRegistry
{
    private readonly Dictionary<string, IModuleHandler> _handlers = new(StringComparer.OrdinalIgnoreCase);

    public ModuleRegistry Add<T>(ModuleDef def) where T : Record, new()
    {
        def.EntityType = typeof(T);
        _handlers.Add(def.Key, new ModuleHandler<T>(def, this));
        return this;
    }

    public IModuleHandler Get(string key) => _handlers.TryGetValue(key, out var h) ? h : throw new KeyNotFoundException($"Unknown module '{key}'");
    public bool TryGet(string key, out IModuleHandler handler) => _handlers.TryGetValue(key, out handler!);
    public IEnumerable<ModuleDef> All => _handlers.Values.Select(h => h.Def).OrderBy(d => d.Order);
}

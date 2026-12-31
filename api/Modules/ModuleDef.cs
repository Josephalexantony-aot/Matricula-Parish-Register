using Cdms.Api.Data;

namespace Cdms.Api.Modules;

public enum FieldType
{
    Text, LongText, Date, Integer, Decimal, Bool,
    /// <summary>Dropdown from Options (with AllowOther: free text with suggestions).</summary>
    Select,
    /// <summary>M / F</summary>
    Sex,
    /// <summary>Guid link to a record of module Ref (shown as a searchable picker).</summary>
    Reference,
    Phone, Email, Year, Time,
}

/// <summary>One field of a module: drives validation on the server and the form/list/detail screens in the browser.</summary>
public sealed record FieldDef(string Key, string Label, FieldType Type = FieldType.Text)
{
    public bool Required { get; init; }
    public string[]? Options { get; init; }
    public bool AllowOther { get; init; }
    /// <summary>Show as a column in the list.</summary>
    public bool List { get; init; }
    /// <summary>Included in the free-text search.</summary>
    public bool Search { get; init; }
    /// <summary>Offer as a filter above the list (Select, Gender, Bool, Reference, Year, Date range).</summary>
    public bool Filter { get; init; }
    /// <summary>Starts a new section heading in forms and detail views.</summary>
    public string? Section { get; init; }
    /// <summary>For Reference fields: the module key the value points to.</summary>
    public string? Ref { get; init; }
    public int? MaxLength { get; init; }
    public string? Help { get; init; }
    /// <summary>Dates must not be in the future.</summary>
    public bool NotFuture { get; init; }
    /// <summary>Set by the system (numbering, links); shown but not editable.</summary>
    public bool ReadOnly { get; init; }
    /// <summary>Takes the full width of the form.</summary>
    public bool Wide { get; init; }
    /// <summary>Not shown on the form for a new record (still on Edit; a value passed in, e.g. the member link, is still saved).</summary>
    public bool HideOnNew { get; set; }
    /// <summary>Never shown on a form or a record page (kept for the title, list and search, e.g. a name filled in on save).</summary>
    public bool Hidden { get; init; }
    /// <summary>Required on the record's own form and once saved, but a new record made elsewhere (e.g. from the member form) may leave it empty.</summary>
    public bool AutoOnNew { get; init; }
    /// <summary>A special input on the form, e.g. "familyMembers": pick members of the family chosen in the form (stored as "name, name").</summary>
    public string? Input { get; init; }
    /// <summary>Malayalam text: rendered with a Malayalam-capable font.</summary>
    public bool Malayalam { get; init; }
}

public sealed class ModuleDef
{
    public required string Key { get; init; }
    public required string Title { get; init; }
    public required string Singular { get; init; }
    /// <summary>Menu group, e.g. "Parish", "Registers", "Informations", "Activities", "Administration", "Accounts", "Institutions".</summary>
    public required string Menu { get; init; }
    /// <summary>Set by <see cref="ModuleRegistry.Add{T}"/>.</summary>
    public Type EntityType { get; internal set; } = typeof(object);
    public required FieldDef[] Fields { get; init; }
    /// <summary>Field used as the record's title in lists, pickers and the audit log.</summary>
    public required string TitleField { get; init; }
    public string? SubtitleField { get; init; }
    public string? Description { get; init; }
    public string? Icon { get; init; }
    public string DefaultSort { get; init; } = "createdAt";
    /// <summary>
    /// Extra sort orders for list columns that are worked out rather than stored (e.g. "living" on Members): sort key →
    /// an expression on the entity (e.g. <c>x => x.Status == Deceased ? 1 : 0</c>). Rows that tie are ordered by the title.
    /// </summary>
    public IReadOnlyDictionary<string, System.Linq.Expressions.LambdaExpression>? ExtraSorts { get; init; }
    public bool DefaultSortDesc { get; init; } = true;
    public int Order { get; init; }
    /// <summary>Hidden from the menu (reached from other screens only).</summary>
    public bool HiddenInMenu { get; init; }
    /// <summary>Fields sent with every list row although not shown as columns (e.g. the date of birth for the Members list's Age).</summary>
    public string[] ListData { get; init; } = [];
    /// <summary>For an <see cref="ExtraSorts"/> key: a true/false test whose "true" rows always come last (e.g. no date of birth).</summary>
    public Dictionary<string, System.Linq.Expressions.LambdaExpression>? ExtraSortsLast { get; init; }
    /// <summary>Custom screen in the web app instead of the generic one (e.g. "families").</summary>
    public string? CustomRoute { get; init; }
    public bool AllowCreate { get; init; } = true;
    /// <summary>
    /// Administrators may delete records entered by mistake. Deleting is always refused while other records still
    /// link to the record or a certificate was issued from/for it, and the deleted data stays in the history.
    /// Off only where records must never disappear (numbered receipts and vouchers: cancel them instead).
    /// </summary>
    public bool AllowDelete { get; init; } = true;
    /// <summary>Certificate types that can be issued from a record of this module.</summary>
    public string[] Certificates { get; init; } = [];

    /// <summary>Extra validation: add messages to the dictionary (field key → messages).</summary>
    public Func<Record, ModuleContext, Task>? Validate { get; init; }
    /// <summary>Runs before saving a valid record: numbering, links, side effects on other records.</summary>
    public Func<Record, ModuleContext, Task>? BeforeSave { get; init; }
}

public sealed class ModuleContext(ParishDbContext db, bool isNew, Dictionary<string, string[]> errors)
{
    public ParishDbContext Db { get; } = db;
    public bool IsNew { get; } = isNew;
    public Dictionary<string, string[]> Errors { get; } = errors;
    public void Error(string field, string message) =>
        Errors[field] = Errors.TryGetValue(field, out var m) ? [.. m, message] : [message];
    /// <summary>Things the save also did (e.g. updated the linked member), shown to the user afterwards.</summary>
    public List<string> Notes { get; } = [];
    public void Note(string message) => Notes.Add(message);
    /// <summary>Other records this save changed (e.g. the linked member), so what is derived from them can be refreshed.</summary>
    public HashSet<Guid> Touched { get; } = [];
}

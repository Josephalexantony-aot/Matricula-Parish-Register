namespace Cdms.Api.Modules;

/// <summary>Shared helpers so every search box in the app behaves the same way.</summary>
public static class SearchText
{
    /// <summary>The words typed, in order (at most six). "Rosamma  Thomas" → ["Rosamma", "Thomas"].</summary>
    public static string[] Tokens(string? text) =>
        string.IsNullOrWhiteSpace(text) ? [] : text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Take(6).ToArray();

    /// <summary>The escape character used with <see cref="Pattern"/> in LIKE.</summary>
    public const string Escape = "\\";

    /// <summary>"%word%" for LIKE, with the user's % and _ treated as ordinary characters.</summary>
    public static string Pattern(string word) =>
        "%" + word.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_") + "%";

    /// <summary>
    /// For registers whose displayed title is worked out rather than stored, the fields that hold the record's OWN name
    /// (the person, the couple, the family and house) — as opposed to parents, godparents or places. Used to list real name
    /// matches first, and by pickers that should find only the person asked for.
    /// </summary>
    public static readonly Dictionary<string, string[]> OwnNameFields = new()
    {
        ["baptisms"] = ["baptismName", "petName", "houseName"],
        ["communions"] = ["baptismName", "civilName", "houseName"],
        ["confirmations"] = ["baptismName", "civilName", "houseName"],
        ["deaths"] = ["baptismName", "civilName", "houseName"],
        ["betrothals"] = ["groomBaptismName", "groomCivilName", "groomHouseName", "brideBaptismName", "brideCivilName", "brideHouseName"],
        ["marriages"] = ["groomBaptismName", "groomCivilName", "groomHouseName", "brideBaptismName", "brideCivilName", "brideHouseName"],
        ["parishioners"] = ["name", "baptismalName", "nameMalayalam"],
        ["families"] = ["name", "nameMalayalam", "headPerson"],
        ["transfers"] = ["familyName", "headOfFamily"],
    };
}

/// <summary>
/// Paging for every list: 10 / 30 / 50 rows per page, or "All" (sent as a large page size). The page size is limited once,
/// and the same limited size is used to skip and to take (before, a page size over the limit skipped rows).
/// </summary>
public static class Paging
{
    /// <summary>"All": the largest page size accepted.</summary>
    public const int All = 100_000;
    public static int Size(int pageSize) => Math.Clamp(pageSize, 1, All);
    /// <summary>Rows to skip for a 1-based page (no overflow for silly page numbers).</summary>
    public static int Skip(int page, int pageSize) => (int)Math.Min(int.MaxValue, (Math.Max(page, 1) - 1L) * Size(pageSize));
}

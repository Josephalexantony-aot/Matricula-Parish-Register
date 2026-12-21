namespace Matricula.Api.Modules;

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

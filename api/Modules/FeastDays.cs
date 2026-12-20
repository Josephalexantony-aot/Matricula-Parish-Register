using System.Globalization;
using System.Text.RegularExpressions;

namespace ParishNext.Api.Modules;

/// <summary>
/// Ward feast days: a day and month that repeat every year, stored as text in one form ("20 January").
/// Also holds suggested feast dates for wards named after saints (offered to the user, never applied automatically).
/// </summary>
public static partial class FeastDays
{
    private static readonly string[] Months = CultureInfo.InvariantCulture.DateTimeFormat.MonthNames[..12];

    public static string Format(int month, int day) => $"{day} {Months[month - 1]}";

    /// <summary>Reads "20 January", "January 20", "20 Jan", "20/01", "20-01", "20.01" (day first, as written in India).</summary>
    public static bool TryParse(string? text, out int month, out int day)
    {
        month = day = 0;
        if (string.IsNullOrWhiteSpace(text)) return false;
        var s = text.Trim().ToLowerInvariant().Replace(",", " ");
        var m = NumericForm().Match(s);
        if (m.Success) { day = int.Parse(m.Groups[1].Value); month = int.Parse(m.Groups[2].Value); }
        else
        {
            var words = s.Split([' ', '-', '/', '.'], StringSplitOptions.RemoveEmptyEntries);
            int? d = null, mo = null;
            foreach (var w in words)
            {
                var digits = OrdinalSuffix().Replace(w, "");
                if (int.TryParse(digits, out var n)) d ??= n;
                else
                {
                    var idx = Array.FindIndex(Months, x => w.Length >= 3 && x.StartsWith(w, StringComparison.OrdinalIgnoreCase));
                    if (idx >= 0) mo ??= idx + 1;
                }
            }
            if (d is null || mo is null) return false;
            day = d.Value; month = mo.Value;
        }
        return month is >= 1 and <= 12 && day >= 1 && day <= DateTime.DaysInMonth(2024, month); // 2024: allow 29 February
    }

    [GeneratedRegex(@"^(\d{1,2})\s*[/\-.]\s*(\d{1,2})$")]
    private static partial Regex NumericForm();

    [GeneratedRegex(@"(st|nd|rd|th)$")]
    private static partial Regex OrdinalSuffix();

    /// <summary>
    /// Feast days for common ward patrons (universal calendar dates as kept in Kerala parishes).
    /// Ambiguous names (several saints of that name) and moveable feasts (Pentecost, Holy Family) are deliberately left out.
    /// </summary>
    private static readonly (string[] Names, int Month, int Day, string Saint)[] Known =
    [
        (["sebastian"], 1, 20, "St. Sebastian"),
        (["rani maria"], 2, 25, "Blessed Rani Maria"),
        (["joseph"], 3, 19, "St. Joseph"),
        (["george"], 4, 23, "St. George"),
        (["damien"], 5, 10, "St. Damien of Molokai"),
        (["thomas"], 7, 3, "St. Thomas the Apostle (Dukhrana)"),
        (["maria goretti", "goretti"], 7, 6, "St. Maria Goretti"),
        (["ann", "anns", "anne"], 7, 26, "St. Anne"),
        (["alphonsa"], 7, 28, "St. Alphonsa"),
        (["vianney", "maria vianney", "john vianney"], 8, 4, "St. John Mary Vianney"),
        (["kolbe", "maximilian"], 8, 14, "St. Maximilian Kolbe"),
        (["augustine"], 8, 28, "St. Augustine"),
        (["mother theresa", "mother teresa", "teresa of calcutta"], 9, 5, "St. Teresa of Calcutta"),
        (["holy cross"], 9, 14, "Exaltation of the Holy Cross"),
        (["vincent"], 9, 27, "St. Vincent de Paul"),
        (["little flower", "therese", "thérèse"], 10, 1, "St. Thérèse of Lisieux (Little Flower)"),
        (["jude"], 10, 28, "St. Jude"),
    ];

    public static (int Month, int Day, string Saint)? Suggest(string wardName)
    {
        var n = " " + Regex.Replace(wardName.ToLowerInvariant().Replace("st.", " ").Replace("saint", " "), @"[^a-zà-ÿ ]", " ") + " ";
        foreach (var k in Known)
            if (k.Names.Any(name => n.Contains($" {name} ")))
                return (k.Month, k.Day, k.Saint);
        return null;
    }
}

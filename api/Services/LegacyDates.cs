using System.Globalization;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;

namespace Cdms.Api.Services;

/// <summary>
/// Dates that were free text in the old system are real dates now (entered with the DD-MM-YYYY calendar field):
/// the Betrothal Register's confirmation, banns and proposed marriage dates ("13/09/2015, 20/09/2015, 27/09/2015"),
/// the Baptism Register's confirmation and holy communion dates, and a convent member's "To" date.
/// At start-up this fills each new date that is still empty from the old text (kept unchanged in its own column), so it is
/// safe to run every time; text that is not a date is left as it is.
/// </summary>
public static partial class LegacyDates
{
    private static readonly string[] Formats =
        ["d/M/yyyy", "d-M-yyyy", "d.M.yyyy", "yyyy-M-d", "d/M/yy", "d-M-yy", "yyyy-M-d H:mm:ss", "yyyy-M-dTH:mm:ss", "d/M/yyyy H:mm:ss"];

    [GeneratedRegex(@"\s*(?:,|;|&|\band\b)\s*", RegexOptions.IgnoreCase)]
    private static partial Regex Separators();

    public static DateOnly? Parse(string? text)
    {
        var t = text?.Trim().TrimEnd(',', '.', ';').Trim();
        if (string.IsNullOrEmpty(t)) return null;
        return DateOnly.TryParseExact(t, Formats, CultureInfo.InvariantCulture, DateTimeStyles.None, out var d) && d.Year >= 1800 ? d : null;
    }

    /// <summary>Up to three dates from a list such as "29/11/2015, 6/12/2015, 13/12/2015".</summary>
    public static List<DateOnly> ParseList(string? text) =>
        string.IsNullOrWhiteSpace(text) ? [] : Separators().Split(text).Select(Parse).OfType<DateOnly>().Take(3).ToList();

    public static async Task<(int Filled, int NotReadable)> FillAsync(ParishDbContext db, CancellationToken ct = default)
    {
        var rows = await db.Set<BetrothalRecord>()
            .Where(x => (x.GroomConfirmationDate != null && x.GroomDateOfConfirmation == null)
                     || (x.BrideConfirmationDate != null && x.BrideDateOfConfirmation == null)
                     || (x.DateOfBanns != null && x.BannsDate1 == null)
                     || (x.ProposedMarriageDate != null && x.DateOfProposedMarriage == null))
            .ToListAsync(ct);
        int filled = 0, unreadable = 0;
        void Set(string? old, DateOnly? current, Action<DateOnly> set)
        {
            if (current is not null || string.IsNullOrWhiteSpace(old)) return;
            if (Parse(old) is { } d) { set(d); filled++; } else unreadable++;
        }
        foreach (var x in rows)
        {
            Set(x.GroomConfirmationDate, x.GroomDateOfConfirmation, d => x.GroomDateOfConfirmation = d);
            Set(x.BrideConfirmationDate, x.BrideDateOfConfirmation, d => x.BrideDateOfConfirmation = d);
            Set(x.ProposedMarriageDate, x.DateOfProposedMarriage, d => x.DateOfProposedMarriage = d);
            if (x.BannsDate1 is null && !string.IsNullOrWhiteSpace(x.DateOfBanns))
            {
                var banns = ParseList(x.DateOfBanns);
                if (banns.Count == 0) unreadable++;
                else { x.BannsDate1 = banns[0]; x.BannsDate2 = banns.Count > 1 ? banns[1] : null; x.BannsDate3 = banns.Count > 2 ? banns[2] : null; filled++; }
            }
        }

        var baptisms = await db.Set<BaptismRecord>()
            .Where(x => (x.ConfirmationInfo != null && x.DateOfConfirmation == null) || (x.HolyCommunionInfo != null && x.DateOfHolyCommunion == null))
            .ToListAsync(ct);
        foreach (var x in baptisms)
        {
            Set(x.ConfirmationInfo, x.DateOfConfirmation, d => x.DateOfConfirmation = d);
            Set(x.HolyCommunionInfo, x.DateOfHolyCommunion, d => x.DateOfHolyCommunion = d);
        }
        var sisters = await db.Set<ConventMember>().Where(x => x.ToDate != null && x.DateTo == null).ToListAsync(ct);
        foreach (var x in sisters) Set(x.ToDate, x.DateTo, d => x.DateTo = d);

        if (filled > 0) await db.SaveChangesAsync(ct);
        return (filled, unreadable);
    }
}

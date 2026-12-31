namespace Cdms.Api.Certificates;

/// <param name="Key">Stable key stored on each issued certificate.</param>
/// <param name="Name">Name shown in the app.</param>
/// <param name="Source">Module the certificate is issued from.</param>
/// <param name="Parties">For two-party records, the party the certificate is about must be chosen (e.g. NOC Form A).</param>
public record CertificateType(string Key, string Name, string Source, string[]? Parties = null, string? Description = null);

/// <summary>
/// All certificate types (from the legacy system's 18 working types, see docs/legacy/02-registers-certificates.md §4).
/// The printed layouts live in the web app (web/src/certificates/).
/// </summary>
public static class CertificateTypes
{
    public static readonly CertificateType[] All =
    [
        new("baptism", "Baptism Certificate", "baptisms"),
        new("communion", "Holy Communion Certificate", "communions"),
        new("confirmation", "Confirmation Certificate", "confirmations"),
        new("nocBetrothal", "NOC for Betrothal (Form A)", "betrothals", ["Groom", "Bride"], "Issued to one party before the betrothal."),
        new("betrothal", "Certificate of Betrothal (Form B)", "betrothals"),
        new("nocMarriage", "NOC for Marriage (Form C)", "betrothals"),
        new("marriage", "Certificate of Marriage (Form D)", "marriages"),
        new("marriageConfirmed", "Marriage Register Entry Confirmed (Form E)", "marriages"),
        new("marriageCivil", "Certificate of Marriage (civil purposes)", "marriages"),
        new("death", "Death Certificate", "deaths"),
        new("transfer", "Transfer Certificate", "transfers"),
        new("aalmasthithi", "Aalmasthithi Certificate", "families", Description: "Family status certificate with all current members and their sacrament records."),
        new("godparent", "Eligibility to be Godparent", "parishioners"),
        new("conduct", "Conduct Certificate", "parishioners"),
        new("parishioner", "Parishioner Certificate", "parishioners"),
        new("community", "Community Certificate", "parishioners"),
        new("preMarriage", "Application for Marriage Preparation Course", "parishioners"),
    ];

    /// <summary>No longer issued, but still known so certificates issued earlier (or imported from the old system) reprint.</summary>
    public static readonly CertificateType[] Retired =
    [
        new("birth", "Birth Certificate", "baptisms"),
    ];

    /// <summary>Any known type, retired ones included (for reprinting and importing).</summary>
    public static CertificateType? Find(string key) => All.Concat(Retired).FirstOrDefault(t => t.Key.Equals(key, StringComparison.OrdinalIgnoreCase));

    /// <summary>A type that can be issued now (not retired).</summary>
    public static CertificateType? FindIssuable(string key) => All.FirstOrDefault(t => t.Key.Equals(key, StringComparison.OrdinalIgnoreCase));

    public static IEnumerable<CertificateType> ForModule(string module) => All.Where(t => t.Source == module);
}

using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;
using ParishNext.Api.Certificates;
using ParishNext.Api.Data;

namespace ParishNext.Api.Import;

// Legacy certificate_issue → CertificateIssue (docs/legacy/02-registers-certificates.md §3, §4.1; docs/build/certificates.md).
// Each row is mapped to a certificate type key and linked to the record it was issued from, so it can be reprinted.
public partial class LegacyImporter
{
    private const string CertTable = "certificate_issue";

    /// <summary>Rows with an id up to this value come from the old (2015–2020) program, which numbered the types differently.</summary>
    private const long LastOldAppCertificateId = 966;

    /// <summary>cert_id of the current program (2024 on) → type key. 3 Initiation, 11 (dropdown "civil", broken) and 18 Cert.Form are not mapped.</summary>
    private static readonly Dictionary<long, string> CurrentCertIds = new()
    {
        [1] = "birth", [2] = "baptism", [4] = "confirmation", [5] = "communion", [6] = "nocBetrothal", [60] = "nocBetrothal",
        [7] = "betrothal", [8] = "nocMarriage", [9] = "marriage", [10] = "marriageConfirmed", [90] = "marriageCivil",
        [12] = "godparent", [13] = "conduct", [14] = "transfer", [15] = "parishioner", [16] = "community", [17] = "death",
        [19] = "aalmasthithi", [20] = "preMarriage",
    };

    /// <summary>cert_id of the old program (2015–2020) → type key.</summary>
    private static readonly Dictionary<long, string> OldCertIds = new()
    {
        [0] = "birth", [2] = "baptism", [3] = "confirmation", [16] = "communion", [5] = "nocBetrothal", [6] = "betrothal",
        [7] = "nocMarriage", [8] = "marriage", [15] = "marriageConfirmed", [14] = "marriageCivil", [9] = "godparent",
        [10] = "conduct", [11] = "transfer", [12] = "parishioner", [13] = "community", [4] = "death", [17] = "preMarriage",
    };

    /// <summary>Certificate names used by both programs (letters and digits only, lower case) → type key.</summary>
    private static readonly Dictionary<string, string> CertNames = new()
    {
        ["birth"] = "birth", ["birthcertificate"] = "birth",
        ["baptism"] = "baptism", ["baptisam"] = "baptism", ["baptismcertificate"] = "baptism", ["baptisamcertificate"] = "baptism",
        ["holycommunion"] = "communion", ["holycommunioncertificate"] = "communion",
        ["confirmation"] = "confirmation", ["confirmationcertificate"] = "confirmation",
        ["nocforbetrothalforma"] = "nocBetrothal",
        ["betrothalformb"] = "betrothal",
        ["nocformarriageformc"] = "nocMarriage", ["marriageformc"] = "nocMarriage",
        ["marriageformd"] = "marriage",
        ["tomarriageregisterforme"] = "marriageConfirmed", ["marriageforme"] = "marriageConfirmed",
        ["marriagecertcivil"] = "marriageCivil", ["marriagecertificatecivil"] = "marriageCivil",
        ["death"] = "death", ["deathcertificate"] = "death",
        ["parishtransfercertificate"] = "transfer", ["transfercertificate"] = "transfer", ["transfer"] = "transfer",
        ["aalmasthithicertificate"] = "aalmasthithi", ["athmasthithicertificate"] = "aalmasthithi", ["athmashithicertificate"] = "aalmasthithi",
        ["aalmasthithi"] = "aalmasthithi", ["athmasthithi"] = "aalmasthithi",
        ["eligibilitytobegodparent"] = "godparent", ["godparentcertificate"] = "godparent",
        ["conduct"] = "conduct", ["conductcertificate"] = "conduct",
        ["parishionercertificate"] = "parishioner",
        ["community"] = "community", ["communitycertificate"] = "community",
        ["premarriagecourse"] = "preMarriage",
    };

    /// <summary>Known broken/placeholder types of the legacy program (no printable layout).</summary>
    private static readonly HashSet<string> BrokenCertNames = ["initiation", "certform"];

    // The signature is kept for LegacyImporter.cs; the maps are also available as fields.
    private void ImportCertificates(SqliteConnection src, Dictionary<long, BaptismRecord> baptisms, Dictionary<long, Parishioner> people)
    {
        var rows = Read(src, CertTable)
            .OrderBy(r => Str(r, "issue_date") ?? "").ThenBy(r => Long(r, "id") ?? 0).ToList();
        var perType = new Dictionary<string, int>();
        var unresolved = 0;
        var serial = 0;
        foreach (var r in rows)
        {
            var id = Long(r, "id") ?? 0;
            var rawName = Str(r, "certificate_name");
            var key = CertificateTypeKey(id, Long(r, "cert_id"), rawName);
            var type = key is null ? null : CertificateTypes.Find(key);

            var cert = new CertificateIssue
            {
                LegacyId = id,
                SerialNo = ++serial,
                TypeKey = type?.Key ?? "legacy",
                CertificateType = type?.Name ?? NormaliseCertificateName(rawName),
                Name = Str(r, "name") ?? "",
                HouseName = Str(r, "house_name"),
                IssueDate = Date(r, "issue_date", CertTable, id),
                SignedBy = Str(r, "signed_by"),
                IssuedBy = Str(r, "issued_by"),
                ReceivedBy = Str(r, "received_by"),
                Remarks = Str(r, "remarks"),
            };

            if (type is null)
                _r.Warn(CertTable, id, "Certificate type not printable",
                    $"Old certificate type '{rawName}' (cert_id {Str(r, "cert_id")}) has no layout in the new system; it is kept in the list but cannot be reprinted.");
            else if (!LinkCertificate(cert, type, r, id, baptisms, people))
            {
                unresolved++;
                _r.Warn(CertTable, id, "Certificate source not found",
                    $"The {type.Name.ToLowerInvariant()} No. {id} refers to a record that was not found (register_id {Str(r, "register_id") ?? "-"}, parishioner_id {Str(r, "parishioner_id") ?? "-"}); it is kept in the list but cannot be reprinted.");
            }

            if (cert.Name.Length == 0) cert.Name = people.Values.FirstOrDefault(p => p.Id == cert.ParishionerId)?.Name ?? "";
            perType[cert.TypeKey] = perType.GetValueOrDefault(cert.TypeKey) + 1;
            db.Certificates.Add(cert);
        }

        foreach (var (k, n) in perType.OrderByDescending(x => x.Value))
            _r.Notes[$"Certificates imported as '{CertificateTypes.Find(k)?.Name ?? "legacy (not printable)"}'"] = n;
        if (unresolved > 0) _r.Notes["Certificates whose source record was not found (not printable)"] = unresolved;
        _r.Counts[CertTable] = [rows.Count, serial];
    }

    /// <summary>
    /// Type key of a legacy certificate row. The name is the reliable key (both programs stored it); cert_id is used when the name
    /// is not recognised, with the old numbering for rows of the old program (id ≤ 966, ids were random 13-digit numbers later).
    /// </summary>
    private string? CertificateTypeKey(long id, long? certId, string? rawName)
    {
        var old = id <= LastOldAppCertificateId;
        var alnum = Regex.Replace(TrailingCode.Replace(rawName ?? "", ""), "[^A-Za-z0-9]", "").ToLowerInvariant();
        if (BrokenCertNames.Contains(alnum)) return null;
        if (!old && certId is 3 or 11 or 18) return null; // Initiation, broken "civil" dropdown, Cert.Form

        var byName = CertNames.GetValueOrDefault(alnum)
            ?? (Regex.IsMatch(alnum, "^bapti[sz]a?m") ? "baptism" : Regex.IsMatch(alnum, "^(aal|ath)mas?t?h") ? "aalmasthithi" : null);
        var byId = certId is long c ? (old ? OldCertIds : CurrentCertIds).GetValueOrDefault(c) : null;
        if (byName is not null && byId is not null && byName != byId)
            _r.Note($"Certificate: cert_id and name disagree → name used ({(old ? "old" : "current")} cert_id {certId}, '{TrailingCode.Replace(rawName ?? "", "").Trim()}')");
        if (byName is null && byId is not null)
            _r.Note($"Certificate: name not recognised → type taken from {(old ? "old" : "current")} cert_id {certId}");
        return byName ?? byId;
    }

    /// <summary>Sets SourceModule/SourceId, Party, ParishionerId and FamilyId. False when the source record was not found.</summary>
    private bool LinkCertificate(CertificateIssue cert, CertificateType type, Dictionary<string, object?> r, long id,
        Dictionary<long, BaptismRecord> baptisms, Dictionary<long, Parishioner> people)
    {
        var regId = Long(r, "register_id") is long x && x > 0 ? x : (long?)null;
        var pid = Long(r, "parishioner_id") is long y && y > 0 ? y : (long?)null;
        var person = pid is long p ? people.GetValueOrDefault(p) : null;
        Guid? FamilyOfPerson(Parishioner? pp) => pp?.Family?.Id ?? pp?.FamilyId;

        // Register record by register_id; the old program often stored 0 there and only the person, so fall back to the person's entry.
        T? Find<T>(Dictionary<long, T> map, Func<T, bool> ofPerson) where T : Record
        {
            if (regId is long rid && map.TryGetValue(rid, out var rec)) return rec;
            if (person is null) return null;
            var match = map.Values.Where(ofPerson).ToList();
            if (match.Count > 0) _r.Note($"Certificate: register_id missing → {type.Name} linked through the person's register entry");
            return match.Count > 0 ? match[^1] : null;
        }
        void Link(Record rec, Guid? personId, Guid? familyId)
        {
            cert.SourceModule = type.Source;
            cert.SourceId = rec.Id;
            cert.ParishionerId = personId ?? person?.Id;
            cert.FamilyId = familyId ?? FamilyOfPerson(person);
        }
        Guid? Pid(Guid? g, Parishioner? nav = null) => nav?.Id ?? g;

        switch (type.Source)
        {
            case "baptisms":
                {
                    var b = Find(baptisms, b => Pid(b.ParishionerId, b.Parishioner) == person!.Id);
                    if (b is null) return false;
                    Link(b, Pid(b.ParishionerId, b.Parishioner), b.FamilyId ?? FamilyOfPerson(b.Parishioner));
                    return true;
                }
            case "communions":
                {
                    var c = Find(_communions, c => c.ParishionerId == person!.Id);
                    if (c is null) return false;
                    Link(c, c.ParishionerId, c.FamilyId);
                    return true;
                }
            case "confirmations":
                {
                    var c = Find(_confirmations, c => c.ParishionerId == person!.Id);
                    if (c is null) return false;
                    Link(c, c.ParishionerId, c.FamilyId);
                    return true;
                }
            case "deaths":
                {
                    var d = Find(_deaths, d => d.ParishionerId == person!.Id);
                    if (d is null) return false;
                    Link(d, d.ParishionerId, d.FamilyId);
                    return true;
                }
            case "betrothals":
                {
                    var b = Find(_betrothals, b => b.GroomParishionerId == person!.Id || b.BrideParishionerId == person!.Id);
                    if (b is null) return false;
                    var party = type.Key == "nocBetrothal" ? FormAParty(Long(r, "cert_id"), id, b, person, Str(r, "name")) : null;
                    cert.Party = party;
                    if (party == "Groom") Link(b, b.GroomParishionerId, b.GroomFamilyId);
                    else if (party == "Bride") Link(b, b.BrideParishionerId, b.BrideFamilyId);
                    else Link(b, b.BrideParishionerId ?? b.GroomParishionerId, b.BrideFamilyId ?? b.GroomFamilyId); // legacy stored the woman
                    return true;
                }
            case "marriages":
                {
                    var m = Find(_marriages, m => m.GroomParishionerId == person!.Id || m.BrideParishionerId == person!.Id);
                    if (m is null) return false;
                    Link(m, m.BrideParishionerId ?? m.GroomParishionerId, m.BrideFamilyId ?? m.GroomFamilyId);
                    return true;
                }
            case "transfers":
                {
                    // Transfer: register_id = transfer row, parishioner_id = family (current program).
                    var family = pid is long fp ? _families.GetValueOrDefault(fp) : null;
                    var t = regId is long rid && _transfers.TryGetValue(rid, out var tr) ? tr
                        : family is null ? null : _transfers.Values.LastOrDefault(t => t.FamilyId == family.Id);
                    if (t is null) return false;
                    cert.SourceModule = type.Source;
                    cert.SourceId = t.Id;
                    cert.FamilyId = t.FamilyId ?? family?.Id;
                    return true;
                }
            case "families":
                {
                    var f = (regId is long rid ? _families.GetValueOrDefault(rid) : null) ?? (pid is long fp ? _families.GetValueOrDefault(fp) : null);
                    // A few rows stored a member's id instead of the family's.
                    var fid = f?.Id ?? FamilyOfPerson((regId is long rp ? people.GetValueOrDefault(rp) : null) ?? person);
                    if (fid is null) return false;
                    if (f is null) _r.Note("Certificate: Aalmasthithi stored a member id → linked to the member's family");
                    cert.SourceModule = type.Source;
                    cert.SourceId = fid;
                    cert.FamilyId = fid;
                    return true;
                }
            case "parishioners":
                {
                    // Current program: register_id = parishioner_id = person; old program: register_id 0, parishioner_id = person.
                    var pp = (regId is long rid ? people.GetValueOrDefault(rid) : null) ?? person;
                    if (pp is null) return false;
                    cert.SourceModule = type.Source;
                    cert.SourceId = pp.Id;
                    cert.ParishionerId = pp.Id;
                    cert.FamilyId = FamilyOfPerson(pp);
                    return true;
                }
            default:
                return false;
        }
    }

    /// <summary>
    /// Form A is issued to one party. Current program: cert_id 6 = man, 60 = woman. Old program (one id for both): the party whose
    /// parishioner was stored, else the only party filled in, else the stored person's sex.
    /// </summary>
    private string FormAParty(long? certId, long id, BetrothalRecord b, Parishioner? person, string? printedName)
    {
        if (id > LastOldAppCertificateId && certId == 6) return "Groom";
        if (id > LastOldAppCertificateId && certId == 60) return "Bride";
        if (person is not null && b.GroomParishionerId == person.Id) return "Groom";
        if (person is not null && b.BrideParishionerId == person.Id) return "Bride";
        var groom = b.GroomBaptismName is not null || b.GroomCivilName is not null;
        var bride = b.BrideBaptismName is not null || b.BrideCivilName is not null;
        if (groom && !bride) return "Groom";
        if (bride && !groom) return "Bride";
        // The name stored on the certificate is the party's "civil (baptism)" name.
        static bool Named(string? printed, params string?[] names) =>
            printed is not null && names.Any(n => !string.IsNullOrWhiteSpace(n) && printed.Contains(n.Trim(), StringComparison.OrdinalIgnoreCase));
        var groomNamed = Named(printedName, b.GroomCivilName, b.GroomBaptismName);
        var brideNamed = Named(printedName, b.BrideCivilName, b.BrideBaptismName);
        if (groomNamed && !brideNamed) return "Groom";
        if (brideNamed && !groomNamed) return "Bride";
        // Form A is issued by the party's own parish: if only one party is a parishioner here, it is that one.
        if (b.GroomParishionerId is not null && b.BrideParishionerId is null) return "Groom";
        if (b.BrideParishionerId is not null && b.GroomParishionerId is null) return "Bride";
        if (person?.Gender == Gender.Female) return "Bride";
        if (person?.Gender == Gender.Male) return "Groom";
        _r.Warn(CertTable, id, "Form A party unknown", "Could not tell whether this NOC (Form A) was for the groom or the bride; set to the groom. Check before reprinting.");
        return "Groom";
    }

    private static readonly Regex TrailingCode = new(@"\s*\(\d+\)\s*$", RegexOptions.Compiled);

    /// <summary>Old versions numbered certificate types differently, so the name (not cert_id) is the reliable key.</summary>
    public static string NormaliseCertificateName(string? raw)
    {
        var name = TrailingCode.Replace(raw ?? "", "").Trim();
        if (Regex.IsMatch(name, @"^bapti[sz]a?m", RegexOptions.IgnoreCase)) return "Baptism";
        if (name.Length == 0) return "Unknown";
        return name;
    }
}

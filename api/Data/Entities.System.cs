namespace Cdms.Api.Data;

/// <summary>Single-row table: details of the parish this install belongs to (used on certificates).</summary>
public class ParishSettings
{
    public int Id { get; set; } = 1;
    public long? LegacyParishId { get; set; }
    public string ParishName { get; set; } = "";
    public string? ChurchName { get; set; }
    public string? Place { get; set; }
    public string? Address { get; set; }
    public string? Forane { get; set; }
    public string? Diocese { get; set; }
    /// <summary>e.g. "Syro-Malabar" — printed on the Community certificate (was hard-coded in the old system).</summary>
    public string? Rite { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? VicarName { get; set; }
    public string? AssistantVicarName { get; set; }

    // ---- certificate printing (replaces the old, unused printing_setup table)
    /// <summary>True: print on blank paper with the parish heading. False: pre-printed letterhead paper — leave the top blank.</summary>
    public bool PrintLetterhead { get; set; } = true;
    /// <summary>Blank space at the top when using pre-printed letterhead: 50 mm unless changed (the old system used 43 mm).</summary>
    public int LetterheadTopMarginMm { get; set; } = 50;
    /// <summary>Draw a border around the certificate.</summary>
    public bool CertificateBorder { get; set; } = true;
    /// <summary>Jan 2027: the Home page's line "CDMS Admin - … vX.Y.Z" (Administrator → Settings can hide it).</summary>
    public bool ShowCdmsAdmin { get; set; } = true;
    /// <summary>The text of that line (the version is added after it); empty = the usual text.</summary>
    public string? CdmsAdminText { get; set; }
}

public class CertificateIssue : Record
{
    /// <summary>Running certificate number for this parish; continues after the imported history.</summary>
    public int SerialNo { get; set; }
    /// <summary>Certificate type key, e.g. "baptism", "marriage", "aalmasthithi" (see Certificates/CertificateTypes.cs).</summary>
    public string TypeKey { get; set; } = "";
    /// <summary>Display name of the type at the time of issue (legacy names are kept as they were).</summary>
    public string CertificateType { get; set; } = "";
    /// <summary>Module of the record the certificate was issued from (baptisms, marriages, parishioners, families…).</summary>
    public string? SourceModule { get; set; }
    public Guid? SourceId { get; set; }
    /// <summary>For two-party records: which party the certificate is for ("Groom" / "Bride"), e.g. NOC Form A.</summary>
    public string? Party { get; set; }
    public Guid? ParishionerId { get; set; }
    public Guid? FamilyId { get; set; }
    public string Name { get; set; } = "";
    public string? HouseName { get; set; }
    public DateOnly? IssueDate { get; set; }
    public string? SignedBy { get; set; }
    /// <summary>Capacity printed under the signature: "Vicar" or "Asst. Vicar".</summary>
    public string? IssuedBy { get; set; }
    public string? ReceivedBy { get; set; }
    public string? Remarks { get; set; }
    /// <summary>
    /// 1 when first issued; +1 each time the same certificate (same type, record and party) is issued again, which updates
    /// this certificate (same number) instead of adding a new one. 0 on certificates from before revisions were kept (= 1).
    /// </summary>
    public int Revision { get; set; } = 1;
}

/// <summary>One line of a certificate's update history: the state when it was issued or updated, and what was printed.</summary>
[Microsoft.EntityFrameworkCore.Index(nameof(CertificateId), nameof(Revision))]
public class CertificateRevision : Record
{
    public Guid CertificateId { get; set; }
    public int Revision { get; set; }
    /// <summary>"Issued" or "Updated" ("Issued (before history was kept)" for the first line of an older certificate).</summary>
    public string Action { get; set; } = "";
    public DateOnly? IssueDate { get; set; }
    public string? SignedBy { get; set; }
    public string? IssuedBy { get; set; }
    public string Name { get; set; } = "";
    public string? HouseName { get; set; }
    /// <summary>The record the certificate was printed from, as it was at this revision (JSON); null when not known.</summary>
    public string? Snapshot { get; set; }
}

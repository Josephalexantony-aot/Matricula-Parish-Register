namespace ParishNext.Api.Data;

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
    /// <summary>Blank space at the top when using pre-printed letterhead (old system: 1.69 in ≈ 43 mm).</summary>
    public int LetterheadTopMarginMm { get; set; } = 43;
    /// <summary>Draw a border around the certificate.</summary>
    public bool CertificateBorder { get; set; } = true;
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
}

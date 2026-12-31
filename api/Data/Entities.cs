namespace Cdms.Api.Data;

// Every record gets a globally unique Id (safe to merge parish databases centrally later)
// and keeps the id it had in the old system (LegacyId) for traceability.

public static class Gender
{
    public const string Male = "M";
    public const string Female = "F";
}

public static class PersonStatus
{
    /// <summary>Current member (legacy status '').</summary>
    public const string Active = "Active";
    public const string Deceased = "Deceased";
    /// <summary>Has left the parish (legacy 'transfered', and 'transfer' when the whole family was transferred).</summary>
    public const string TransferredOut = "TransferredOut";
    /// <summary>Married and left the family (legacy 'Married').</summary>
    public const string MarriedOut = "MarriedOut";
    /// <summary>Temporarily living elsewhere (legacy 'temp_transfer').</summary>
    public const string TempTransferred = "TempTransferred";
    /// <summary>Transfer pending (legacy 'transfer' = "To transfer" in the old member form).</summary>
    public const string ToTransfer = "ToTransfer";
    public static readonly string[] All = [Active, TempTransferred, ToTransfer, TransferredOut, MarriedOut, Deceased];
}

public static class FamilyStatus
{
    /// <summary>Current family (legacy status '').</summary>
    public const string Active = "Active";
    /// <summary>Legacy 'transfer' / 'transfered'.</summary>
    public const string TransferredOut = "TransferredOut";
    /// <summary>Legacy 'temp_transfer' / 'temp_transfered'.</summary>
    public const string TempTransferred = "TempTransferred";
    public static readonly string[] All = [Active, TempTransferred, TransferredOut];
}

public abstract class Record
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public long? LegacyId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class Ward : Record
{
    public int WardNo { get; set; }
    public string Name { get; set; } = "";
    public string? FeastDay { get; set; }
    /// <summary>Ward office bearers (legacy parish_ward.administration).</summary>
    public string? Administration { get; set; }
    public string? Notes { get; set; }
}

/// <summary>A household of the parish: one entry of the family register ("Athmasthithi / Aalmasthithi").</summary>
public class Family : Record
{
    /// <summary>Athmasthithi (family register) number. Entered by hand in the old system; not always unique.</summary>
    public int? FamilyNo { get; set; }
    /// <summary>Athmasthithi register book number (legacy athmasthithi_book).</summary>
    public int? RegisterBookNo { get; set; }
    /// <summary>Page in the Athmasthithi register book (legacy athmasthithi_page).</summary>
    public int? RegisterPageNo { get; set; }
    public string Name { get; set; } = "";
    public string? NameMalayalam { get; set; }
    public Guid? WardId { get; set; }
    public Ward? Ward { get; set; }
    /// <summary>Ward unit number (legacy family.ward_unit = ward_unit.unit_no).</summary>
    public int? WardUnit { get; set; }
    public string? HouseNo { get; set; }

    // Head of family (free text, as printed on the Aalmasthithi certificate)
    public string? HeadPerson { get; set; }
    public string? HeadFatherName { get; set; }
    public string? HeadMotherName { get; set; }
    /// <summary>Wife/husband of the head: name, diocese, parish, family, father, mother in one text (legacy head_person_wife_details).</summary>
    public string? HeadSpouseDetails { get; set; }

    public string? Place { get; set; }
    public string? Address { get; set; }
    /// <summary>One or more numbers, comma separated.</summary>
    public string? Phone { get; set; }
    /// <summary>Where the family came from / residing here since (free text).</summary>
    public string? ResidingFrom { get; set; }
    /// <summary>When the family separated from its parent family (free text, usually a year).</summary>
    public string? DateOfSeparation { get; set; }
    public int? RegistrationYear { get; set; }

    // Socio-economic details
    public string? LandInPossession { get; set; }
    public string? NatureOfHouse { get; set; }
    public string? HouseOwnership { get; set; }
    public string? ChristianCategory { get; set; }
    public string? Cultivation { get; set; }
    public decimal? MonthlyIncome { get; set; }
    public string? SubscribedPublications { get; set; }
    public bool IsDalitFamily { get; set; }
    /// <summary>Ration card category: "APL" (above poverty line) or "BPL" (below poverty line).</summary>
    public string? EconomicCategory { get; set; }
    /// <summary>Aadhaar No. of any one member of the family (12 digits, stored as "1234 5678 9012"); shown masked on the family page.</summary>
    public string? AadhaarNo { get; set; }
    public int? LedgerPageNo { get; set; }

    public string Status { get; set; } = FamilyStatus.Active;
    public string? Notes { get; set; }
    public List<Parishioner> Members { get; set; } = [];
}

public class Parishioner : Record
{
    /// <summary>Changing it moves the member to another family.</summary>
    public Guid? FamilyId { get; set; }
    public Family? Family { get; set; }
    public string Name { get; set; } = "";
    public string? BaptismalName { get; set; }
    public string? NameMalayalam { get; set; }
    public string? Gender { get; set; }
    /// <summary>Relation to the head of family (free text with suggestions).</summary>
    public string? FamilyPosition { get; set; }
    public bool IsFamilyHead { get; set; }
    public int SortOrder { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public string? FatherName { get; set; }
    public string? MotherName { get; set; }
    public string? SpouseName { get; set; }
    /// <summary>Divorced (added 24 Dec 2026; separate from the ambiguous old flag <see cref="MarriedAndResiding"/>).</summary>
    public bool IsDivorced { get; set; }
    public bool IsMarried { get; set; }

    // Sacraments
    public DateOnly? BaptismDate { get; set; }
    /// <summary>First Holy Communion (legacy column holy_eucharist_details).</summary>
    public DateOnly? HolyCommunionDate { get; set; }
    public DateOnly? ConfirmationDate { get; set; }
    public DateOnly? MarriageDate { get; set; }
    /// <summary>Date of ordination (priests) or religious profession (legacy column annual_confession, relabelled in the old UI).</summary>
    public DateOnly? OrdinationDate { get; set; }

    // Parish life
    /// <summary>Pious associations the person belongs to, comma separated (legacy religious_details).</summary>
    public string? PiousAssociations { get; set; }
    /// <summary>Catechism (Sunday school) class completed.</summary>
    public string? ReligiousStudy { get; set; }
    public string? ParishDuties { get; set; }
    /// <summary>Represents the family (e.g. in the parish assembly). Meaning to be confirmed with the parish.</summary>
    public bool RepresentsFamily { get; set; }
    /// <summary>Needs pastoral attention ("UOR" badge in the old system).</summary>
    public bool NeedsAttention { get; set; }
    /// <summary>
    /// Legacy flag married_and_reside: labelled "Divorced" in the old browser screens but "Married and reside" in the older
    /// program; the data (set almost only on married heads and wives) matches "married and residing here". To be confirmed.
    /// </summary>
    public bool MarriedAndResiding { get; set; }

    // Contact & other
    public string? Phone { get; set; }
    public string? Mobile { get; set; }
    public string? Email { get; set; }
    public string? PresentAddress { get; set; }
    /// <summary>Place of work / study.</summary>
    public string? Place { get; set; }
    public string? BloodGroup { get; set; }
    public string? Education { get; set; }
    public string? Occupation { get; set; }

    public string Status { get; set; } = PersonStatus.Active;
    public string? DeathDetails { get; set; }
    public string? Notes { get; set; }
    public List<BaptismRecord> BaptismRecords { get; set; } = [];
}

public class ImportRun
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public DateTime RunAt { get; set; } = DateTime.UtcNow;
    public string SourcePath { get; set; } = "";
    public string ReportJson { get; set; } = "";
}

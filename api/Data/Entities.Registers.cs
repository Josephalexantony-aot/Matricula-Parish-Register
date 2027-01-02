using Microsoft.EntityFrameworkCore;

namespace Cdms.Api.Data;

// Sacrament registers (spec: docs/legacy/02-registers-certificates.md §2).
// Links to the parish directory are plain Guid? columns (no navigation properties) — except the
// original BaptismRecord.Parishioner navigation, which the DbContext configures explicitly.
// Legacy free-text "date" columns stay strings; real dates are DateOnly?.

/// <summary>Common shape of a register entry that carries a free-text registration number ("&lt;seq&gt;/&lt;yyyy&gt;").</summary>
public interface IRegisterEntry
{
    string? RegistrationNo { get; set; }
}

[Index(nameof(RegistrationNo))]
[Index(nameof(DateOfBaptism))]
[Index(nameof(FamilyId))]
public class BaptismRecord : Record, IRegisterEntry
{
    /// <summary>Null when the person baptised here is not (or no longer) a parishioner.</summary>
    public Guid? ParishionerId { get; set; }
    public Parishioner? Parishioner { get; set; }
    public Guid? FamilyId { get; set; }
    public string? RegistrationNo { get; set; }
    public int? BookNo { get; set; }
    public string? PageNo { get; set; }
    public string BaptismName { get; set; } = "";
    /// <summary>Civil (official) name; legacy column pet_name.</summary>
    public string? PetName { get; set; }
    public string? Gender { get; set; }
    public string? HouseName { get; set; }
    public string? FatherName { get; set; }
    public string? MotherName { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public string? PlaceOfBirth { get; set; }
    public DateOnly? DateOfBaptism { get; set; }
    public string? Parish { get; set; }
    public string? Diocese { get; set; }
    public string? Godfather { get; set; }
    public string? Godmother { get; set; }
    public string? BaptisedBy { get; set; }
    public string? BaptisedAt { get; set; }
    public string? Vicar { get; set; }
    public string? FromOtherParish { get; set; }
    /// <summary>Old free text (kept); the date itself is <see cref="DateOfConfirmation"/>.</summary>
    public string? ConfirmationInfo { get; set; }
    /// <summary>Old free text (kept); the date itself is <see cref="DateOfHolyCommunion"/>.</summary>
    public string? HolyCommunionInfo { get; set; }
    public DateOnly? DateOfConfirmation { get; set; }
    public DateOnly? DateOfHolyCommunion { get; set; }
    public string? Remarks { get; set; }
}

/// <summary>First Holy Communion register (legacy holy_communion_register).</summary>
[Index(nameof(RegistrationNo))]
[Index(nameof(DateOfCommunion))]
[Index(nameof(ParishionerId))]
[Index(nameof(FamilyId))]
public class HolyCommunionRecord : Record, IRegisterEntry
{
    /// <summary>"Civil name (Baptism name)", maintained on save.</summary>
    public string Title { get; set; } = "";
    public string? RegistrationNo { get; set; }
    public int? BookNo { get; set; }
    public string? PageNo { get; set; }
    public Guid? ParishionerId { get; set; }
    public Guid? FamilyId { get; set; }
    public string? HouseName { get; set; }
    public string? BaptismName { get; set; }
    /// <summary>Legacy surname / pet_name (both held the civil name).</summary>
    public string? CivilName { get; set; }
    public string? Gender { get; set; }
    public string? FatherName { get; set; }
    public string? MotherName { get; set; }
    public string? Parish { get; set; }
    public string? Diocese { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public DateOnly? DateOfBaptism { get; set; }
    public DateOnly? DateOfConfirmation { get; set; }   // Jan 2027: printed on the certificate
    public DateOnly? DateOfCommunion { get; set; }
    /// <summary>Legacy from_other_parish (repurposed as "Place of holy Communion").</summary>
    public string? PlaceOfCommunion { get; set; }
    /// <summary>Legacy communion_given_by.</summary>
    public string? Minister { get; set; }
    public string? Celebrant { get; set; }
    public string? Vicar { get; set; }
    public string? Remarks { get; set; }
}

/// <summary>Confirmation register (legacy confirmation_register).</summary>
[Index(nameof(RegistrationNo))]
[Index(nameof(DateOfConfirmation))]
[Index(nameof(ParishionerId))]
[Index(nameof(FamilyId))]
public class ConfirmationRecord : Record, IRegisterEntry
{
    public string Title { get; set; } = "";
    public string? RegistrationNo { get; set; }
    public int? BookNo { get; set; }
    public string? PageNo { get; set; }
    public Guid? ParishionerId { get; set; }
    public Guid? FamilyId { get; set; }
    public string? HouseName { get; set; }
    public string? BaptismName { get; set; }
    public string? CivilName { get; set; }
    public string? Gender { get; set; }
    public string? FatherName { get; set; }
    public string? MotherName { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public DateOnly? DateOfBaptism { get; set; }
    public string? PlaceOfBirth { get; set; }     // Jan 2027: asked on the Confirmation register, in the certificate's order
    public string? PlaceOfBaptism { get; set; }
    public string? Parish { get; set; }
    /// <summary>Legacy celebrant (repurposed as Diocese).</summary>
    public string? Diocese { get; set; }
    public DateOnly? DateOfConfirmation { get; set; }
    public string? PlaceOfConfirmation { get; set; }
    public string? Minister { get; set; }
    /// <summary>Legacy name_of_godfather_mother (one free-text sponsor).</summary>
    public string? Godparent { get; set; }
    /// <summary>Godfather and godmother (parish, house name, name), since 29 Dec 2026; the old combined <see cref="Godparent"/> is kept.</summary>
    public string? Godfather { get; set; }
    public string? Godmother { get; set; }
    public string? Vicar { get; set; }
    public string? FromOtherParish { get; set; }
    public string? Remarks { get; set; }
}

/// <summary>Christian Initiation register (combined baptism/communion/confirmation; legacy initiation_register).</summary>
[Index(nameof(RegistrationNo))]
[Index(nameof(DateOfBaptism))]
[Index(nameof(ParishionerId))]
[Index(nameof(FamilyId))]
public class InitiationRecord : Record, IRegisterEntry
{
    public string Title { get; set; } = "";
    /// <summary>Legacy register_no.</summary>
    public string? RegistrationNo { get; set; }
    public int? BookNo { get; set; }
    public string? PageNo { get; set; }
    public Guid? ParishionerId { get; set; }
    public Guid? FamilyId { get; set; }
    /// <summary>Legacy family_name.</summary>
    public string? HouseName { get; set; }
    public string? BaptismName { get; set; }
    /// <summary>Legacy pet_name.</summary>
    public string? CivilName { get; set; }
    public string? Gender { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public string? PlaceOfBirth { get; set; }
    public DateOnly? DateOfBaptism { get; set; }
    public string? Panchayat { get; set; }
    public string? PanchayatRegNo { get; set; }
    public string? AddressHouseName { get; set; }
    public string? AddressPlace { get; set; }
    public string? PinCode { get; set; }
    public string? District { get; set; }
    public string? State { get; set; }
    public string? Country { get; set; }
    public string? FatherName { get; set; }
    public string? FatherBaptismalName { get; set; }
    public string? FatherFamilyName { get; set; }
    public string? FatherTitle { get; set; }
    public string? FatherProfession { get; set; }
    public string? FatherReligion { get; set; }
    public DateOnly? FatherBornOn { get; set; }
    public string? FatherBornAt { get; set; }
    public string? FatherBaptisedAt { get; set; }
    public string? MotherName { get; set; }
    public string? MotherBaptismalName { get; set; }
    public string? MotherFamilyName { get; set; }
    public string? MotherTitle { get; set; }
    public string? MotherProfession { get; set; }
    public string? MotherReligion { get; set; }
    public DateOnly? MotherBornOn { get; set; }
    public string? MotherBornAt { get; set; }
    public string? MotherBaptisedAt { get; set; }
    public string? Parish { get; set; }
    public string? Diocese { get; set; }
    public string? GodfatherName { get; set; }
    public string? GodfatherFamilyName { get; set; }
    public string? GodfatherParish { get; set; }
    public string? GodmotherName { get; set; }
    public string? GodmotherFamilyName { get; set; }
    public string? GodmotherParish { get; set; }
    public string? Minister { get; set; }
    public string? DesignationPlace { get; set; }
    public string? BaptisedAt { get; set; }
    public string? FromOtherParish { get; set; }
    public string? Vicar { get; set; }
    /// <summary>Free text, as in the baptism register.</summary>
    public string? HolyCommunionInfo { get; set; }
    public string? ConfirmationInfo { get; set; }
    public string? Remarks { get; set; }
}

/// <summary>Betrothal register (legacy betrothal_register). One-sided "Form A NOC" entries have only one party filled.</summary>
[Index(nameof(RegistrationNo))]
[Index(nameof(DateOfBetrothal))]
[Index(nameof(GroomParishionerId))]
[Index(nameof(BrideParishionerId))]
[Index(nameof(GroomFamilyId))]
[Index(nameof(BrideFamilyId))]
public class BetrothalRecord : Record, IRegisterEntry
{
    /// <summary>"Groom &amp; Bride", maintained on save.</summary>
    public string Title { get; set; } = "";
    public string? RegistrationNo { get; set; }
    public int? BookNo { get; set; }
    public string? PageNo { get; set; }

    public Guid? GroomParishionerId { get; set; }
    public Guid? GroomFamilyId { get; set; }
    public string? GroomBaptismName { get; set; }
    public string? GroomCivilName { get; set; }
    /// <summary>"M" / "F": printed on the NOC (Form A); filled in from the member when one is chosen.</summary>
    public string? GroomGender { get; set; }
    public string? GroomHouseName { get; set; }
    public string? GroomFatherName { get; set; }
    public string? GroomMotherName { get; set; }
    public string? GroomParish { get; set; }
    public string? GroomDiocese { get; set; }
    public DateOnly? GroomDateOfBirth { get; set; }
    public DateOnly? GroomDateOfBaptism { get; set; }
    /// <summary>Free text (legacy male_place_of_baptism, repurposed as confirmation date).</summary>
    public string? GroomConfirmationDate { get; set; }
    /// <summary>Older rows kept a place of baptism in the repurposed column; the importer puts non-date text here.</summary>
    public string? GroomPlaceOfBaptism { get; set; }
    public DateOnly? GroomDateOfCommunion { get; set; }   // Jan 2027: printed on Form A
    public DateOnly? BrideDateOfCommunion { get; set; }

    public Guid? BrideParishionerId { get; set; }
    public Guid? BrideFamilyId { get; set; }
    public string? BrideBaptismName { get; set; }
    public string? BrideCivilName { get; set; }
    /// <summary>"M" / "F": printed on the NOC (Form A); filled in from the member when one is chosen.</summary>
    public string? BrideGender { get; set; }
    public string? BrideHouseName { get; set; }
    public string? BrideFatherName { get; set; }
    public string? BrideMotherName { get; set; }
    public string? BrideParish { get; set; }
    public string? BrideDiocese { get; set; }
    public DateOnly? BrideDateOfBirth { get; set; }
    public DateOnly? BrideDateOfBaptism { get; set; }
    public string? BrideConfirmationDate { get; set; }
    /// <summary>Confirmation dates as real dates (24 Dec 2026). The old free-text columns above are kept as they were; start-up fills these from them.</summary>
    public DateOnly? GroomDateOfConfirmation { get; set; }
    public DateOnly? BrideDateOfConfirmation { get; set; }
    public string? BridePlaceOfBaptism { get; set; }

    public DateOnly? DateOfBetrothal { get; set; }
    /// <summary>Legacy from_other_parish.</summary>
    public string? PlaceOfBetrothal { get; set; }
    public string? Minister { get; set; }
    public string? Witness1 { get; set; }
    public string? Witness2 { get; set; }
    /// <summary>Legacy banns_1 (free text, may list several dates).</summary>
    public string? DateOfBanns { get; set; }
    /// <summary>The three banns Sundays as real dates (from the free-text <see cref="DateOfBanns"/> of old entries).</summary>
    public DateOnly? BannsDate1 { get; set; }
    public DateOnly? BannsDate2 { get; set; }
    public DateOnly? BannsDate3 { get; set; }
    /// <summary>Legacy banns_2.</summary>
    public string? ProposedMarriagePlace { get; set; }
    /// <summary>Legacy banns_3 (free text).</summary>
    public string? ProposedMarriageDate { get; set; }
    /// <summary>The proposed marriage date as a real date (from the free-text <see cref="ProposedMarriageDate"/> of old entries).</summary>
    public DateOnly? DateOfProposedMarriage { get; set; }
    /// <summary>Legacy details_of_permission (dispensation).</summary>
    public string? PermissionDetails { get; set; }
    public string? Vicar { get; set; }
    public string? Remarks { get; set; }
}

/// <summary>Marriage register (legacy marriage_register).</summary>
[Index(nameof(RegistrationNo))]
[Index(nameof(DateOfMarriage))]
[Index(nameof(GroomParishionerId))]
[Index(nameof(BrideParishionerId))]
[Index(nameof(GroomFamilyId))]
[Index(nameof(BrideFamilyId))]
public class MarriageRecord : Record, IRegisterEntry
{
    public string Title { get; set; } = "";
    public string? RegistrationNo { get; set; }
    public int? BookNo { get; set; }
    public string? PageNo { get; set; }
    public int? FamilySlNo { get; set; }

    public Guid? GroomParishionerId { get; set; }
    /// <summary>The groom's family before the marriage.</summary>
    public Guid? GroomFamilyId { get; set; }
    public string? GroomHouseName { get; set; }
    public string? GroomBaptismName { get; set; }
    public string? GroomCivilName { get; set; }
    public string? GroomFatherName { get; set; }
    public string? GroomMotherName { get; set; }
    public string? GroomParish { get; set; }
    public string? GroomDiocese { get; set; }
    public DateOnly? GroomDateOfBirth { get; set; }
    public DateOnly? GroomDateOfBaptism { get; set; }
    /// <summary>Printed on Forms D and E; when empty the certificate uses the groom's member record.</summary>
    public DateOnly? GroomDateOfConfirmation { get; set; }
    public DateOnly? GroomDateOfCommunion { get; set; }   // Jan 2027: printed on Form D

    public Guid? BrideParishionerId { get; set; }
    /// <summary>The bride's family before the marriage.</summary>
    public Guid? BrideFamilyId { get; set; }
    public string? BrideHouseName { get; set; }
    public string? BrideBaptismName { get; set; }
    public string? BrideCivilName { get; set; }
    public string? BrideFatherName { get; set; }
    public string? BrideMotherName { get; set; }
    public string? BrideParish { get; set; }
    public string? BrideDiocese { get; set; }
    public DateOnly? BrideDateOfBirth { get; set; }
    public DateOnly? BrideDateOfBaptism { get; set; }
    /// <summary>Printed on Forms D and E; when empty the certificate uses the bride's member record.</summary>
    public DateOnly? BrideDateOfConfirmation { get; set; }
    public DateOnly? BrideDateOfCommunion { get; set; }

    public DateOnly? DateOfMarriage { get; set; }
    public string? PlaceOfMarriage { get; set; }
    /// <summary>Officiating minister (printed as "Minister").</summary>
    public string? BlessedBy { get; set; }
    public string? Celebrants { get; set; }
    public string? Vicar { get; set; }
    public string? Witness1 { get; set; }
    public string? Witness2 { get; set; }
    public DateOnly? DateOfBetrothal { get; set; }
    public string? FromOtherParish { get; set; }
    public string? Conversion { get; set; }
    public string? Remarks { get; set; }
}

/// <summary>Death / burial register (legacy death_register).</summary>
[Index(nameof(RegistrationNo))]
[Index(nameof(DateOfDeath))]
[Index(nameof(ParishionerId))]
[Index(nameof(FamilyId))]
public class DeathRecord : Record, IRegisterEntry
{
    public string Title { get; set; } = "";
    public string? RegistrationNo { get; set; }
    public int? BookNo { get; set; }
    public string? PageNo { get; set; }
    public Guid? ParishionerId { get; set; }
    public Guid? FamilyId { get; set; }
    public string? HouseName { get; set; }
    public string? BaptismName { get; set; }
    public string? CivilName { get; set; }
    public string? Gender { get; set; }
    public string? FatherName { get; set; }
    public string? MotherName { get; set; }
    /// <summary>Legacy name_of_husband_or_wife.</summary>
    public string? SpouseName { get; set; }
    public string? Parish { get; set; }
    public string? Diocese { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    /// <summary>Added 24 Dec 2026.</summary>
    public DateOnly? DateOfBaptism { get; set; }
    public DateOnly? DateOfConfirmation { get; set; }   // Jan 2027: printed on the certificate
    public DateOnly? DateOfCommunion { get; set; }
    public DateOnly? DateOfDeath { get; set; }
    public string? CauseOfDeath { get; set; }
    public DateOnly? DateOfFuneral { get; set; }
    /// <summary>Legacy death_place (printed "Place of Funeral").</summary>
    public string? FuneralPlace { get; set; }
    public string? Minister { get; set; }
    public string? Vicar { get; set; }
    /// <summary>Legacy bool: the deceased was from another parish.</summary>
    public bool FromOtherParish { get; set; }
    public string? Remarks { get; set; }
}

/// <summary>Family tomb register (legacy family_tomb_register).</summary>
[Index(nameof(FamilyId))]
[Index(nameof(RegistrationDate))]
public class FamilyTombRecord : Record
{
    public string FamilyName { get; set; } = "";
    public Guid? FamilyId { get; set; }
    /// <summary>Legacy registration_no (labelled "Order No.", refers to the Orders module).</summary>
    public string? OrderNo { get; set; }
    public DateOnly? RegistrationDate { get; set; }
    /// <summary>Legacy column "type".</summary>
    public string? TombNo { get; set; }
    public string? FeePaidBy { get; set; }
    public decimal? OwnershipFee { get; set; }
    public DateOnly? PaidOn { get; set; }
    public string? BurialDetails { get; set; }
    public string? MembersToBeBuried { get; set; }
    public string? Remarks { get; set; }
}

/// <summary>Family transfer register (legacy transfer_register).</summary>
[Index(nameof(RegistrationNo))]
[Index(nameof(DateOfTransfer))]
[Index(nameof(FamilyId))]
public class TransferRecord : Record, IRegisterEntry
{
    public string? RegistrationNo { get; set; }
    public int? BookNo { get; set; }
    public string? PageNo { get; set; }
    public Guid? FamilyId { get; set; }
    public string FamilyName { get; set; } = "";
    public string? HeadOfFamily { get; set; }
    /// <summary>Free text list "Name (Baptismal name), …" of the members transferred.</summary>
    public string? MembersNames { get; set; }
    /// <summary>Jan 2027: the members transferred (ids, comma-separated), printed on the certificate; empty for older entries.</summary>
    public string? MemberIds { get; set; }
    /// <summary>"Family" (the whole family left), "Members" (some members left the parish) or "NewFamily" (they became a new family here).</summary>
    public string? Kind { get; set; }
    /// <summary>For "NewFamily": the new family made in this parish.</summary>
    public Guid? NewFamilyId { get; set; }
    public string? Ward { get; set; }
    public DateOnly? DateOfTransfer { get; set; }
    public string? FromParish { get; set; }
    public string? FromDiocese { get; set; }
    public string? ToParish { get; set; }
    public string? ToDiocese { get; set; }
    public string? Remarks { get; set; }
}

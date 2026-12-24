using Microsoft.EntityFrameworkCore;

namespace Cdms.Api.Data;

// Parish and institution modules beyond families/parishioners (spec docs/legacy/01-parish-core.md §6-§16).
// Links to other records are plain Guid? columns shown as Reference fields (no navigation properties).

/// <summary>Priests, sisters and brothers who come from this parish (legacy religious_member).</summary>
[Index(nameof(ParishionerId))]
[Index(nameof(Name))]
public class ReligiousMember : Record
{
    /// <summary>Religious name.</summary>
    public string Name { get; set; } = "";
    public Guid? ParishionerId { get; set; }
    /// <summary>Priest / Sister / Brother / Seminarian …</summary>
    public string? Category { get; set; }
    public string? Congregation { get; set; }
    public DateOnly? OrdinationDate { get; set; }
    public DateOnly? ProfessionDate { get; set; }
    public string? Phone { get; set; }
    public string? PresentAddress { get; set; }
    public string? FeastMonth { get; set; }
    public int? FeastDay { get; set; }
    public DateOnly? EntryDate { get; set; }
    public int SortOrder { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Sub-division of a ward (legacy ward_unit). Families refer to it by unit number.</summary>
[Index(nameof(WardId))]
public class WardUnit : Record
{
    public Guid? WardId { get; set; }
    public int? UnitNo { get; set; }
    public string Name { get; set; } = "";
    public string? UnitLeaders { get; set; }
    public string? PrayerMeetings { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Foranes of the diocese (legacy forane).</summary>
public class Forane : Record
{
    public string Name { get; set; } = "";
    public string? Place { get; set; }
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public int? EstablishedYear { get; set; }
    public string? Notes { get; set; }
}

/// <summary>A relation between two parishioners, typically across families (legacy per_relations).</summary>
[Index(nameof(ParishionerId))]
[Index(nameof(RelativeId))]
public class ParishionerRelation : Record
{
    public Guid? ParishionerId { get; set; }
    public string RelationType { get; set; } = "";
    public Guid? RelativeId { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Pious associations of the parish: CML, KCYM, Mathrudeepthi … (legacy pious_organizations).</summary>
public class PiousOrganization : Record
{
    public string Name { get; set; } = "";
    public string? Type { get; set; }
    public string? Administration { get; set; }
    public int? YearOfEstablishment { get; set; }
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public DateOnly? EntryDate { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Member of a pious association (legacy pious_org_member; the name was free text there).</summary>
[Index(nameof(OrganizationId))]
[Index(nameof(ParishionerId))]
public class PiousOrgMember : Record
{
    public Guid? OrganizationId { get; set; }
    public string Name { get; set; } = "";
    public Guid? ParishionerId { get; set; }
    public string? Role { get; set; }
    public DateOnly? StartDate { get; set; }
    public DateOnly? EndDate { get; set; }
    public bool IsActive { get; set; } = true;
    public string? Address { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Schools, hostels and other institutions run by or in the parish (legacy institutions).</summary>
public class Institution : Record
{
    public string Name { get; set; } = "";
    public string? Type { get; set; }
    public string? Administration { get; set; }
    public int? YearOfEstablishment { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Website { get; set; }
    public string? Address { get; set; }
    public DateOnly? EntryDate { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Student / inmate / member of an institution (legacy institution_members).</summary>
[Index(nameof(InstitutionId))]
public class InstitutionMember : Record
{
    public Guid? InstitutionId { get; set; }
    public string Name { get; set; } = "";
    public string? FamilyName { get; set; }
    public Guid? ParishionerId { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public DateOnly? JoiningDate { get; set; }
    public decimal? FeesPaid { get; set; }
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Sisters living in a convent in the parish (legacy convent_member).</summary>
public class ConventMember : Record
{
    public string Name { get; set; } = "";
    public DateOnly? DateOfBirth { get; set; }
    /// <summary>Home parish of the sister.</summary>
    public string? Parish { get; set; }
    public DateOnly? FirstProfessionDate { get; set; }
    public DateOnly? FinalProfessionDate { get; set; }
    public DateOnly? FromDate { get; set; }
    /// <summary>Free text in the old system (e.g. a date or "till date"); kept. The date itself is <see cref="DateTo"/>.</summary>
    public string? ToDate { get; set; }
    public DateOnly? DateTo { get; set; }
    public string? Phone { get; set; }
    public string? FeastMonth { get; set; }
    public int? FeastDay { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Sunday school (catechism) teachers (legacy sunday_school_staff).</summary>
public class SundaySchoolStaff : Record
{
    public string? Prefix { get; set; }
    public string Name { get; set; } = "";
    public string? HouseName { get; set; }
    public Guid? ParishionerId { get; set; }
    public string? Class { get; set; }
    public string? Division { get; set; }
    public string? Subject { get; set; }
    public string? Qualifications { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public DateOnly? JoiningDate { get; set; }
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Sunday school (catechism) students (legacy sunday_school_students).</summary>
[Index(nameof(ParishionerId))]
public class SundaySchoolStudent : Record
{
    public string Name { get; set; } = "";
    public string? BaptismName { get; set; }
    public string? HouseName { get; set; }
    public Guid? ParishionerId { get; set; }
    public string? Class { get; set; }
    public int? Batch { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public string? ParentsName { get; set; }
    public string? ParentsPhone { get; set; }
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public DateOnly? EntryDate { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Arbitrary grouping of families / members, e.g. prayer or subscription groups (legacy family_groups).</summary>
public class FamilyGroup : Record
{
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public string? Notes { get; set; }
}

/// <summary>A family or a person in a family group, with an optional amount received (legacy group_members).</summary>
[Index(nameof(GroupId))]
[Index(nameof(FamilyId))]
public class GroupMember : Record
{
    public Guid? GroupId { get; set; }
    /// <summary>Shown name; filled from the linked person or family when left empty.</summary>
    public string Name { get; set; } = "";
    public Guid? FamilyId { get; set; }
    public Guid? ParishionerId { get; set; }
    public decimal? Receipts { get; set; }
    public string? Notes { get; set; }
}

using Microsoft.EntityFrameworkCore;

namespace ParishNext.Api.Data;

// Informations, Activities, Administration and Accounts (legacy spec 03).
// Module entities: plain Guid? links (shown as Reference fields), no navigation properties.

// ============================================================ Informations

/// <summary>Hierarchical document classification (legacy `classification`, codes like "1.0", "1.1").</summary>
[Index(nameof(Code))]
public class DocumentClassification : Record
{
    public string? Code { get; set; }
    public string Title { get; set; } = "";
    public string? ClassGroup { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Index of scanned parish documents (legacy `documents_scaned`); the scans are attachments.</summary>
public class ScannedDocument : Record
{
    public Guid? ClassificationId { get; set; }
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public int? BookNo { get; set; }
    public int? BookPage { get; set; }
    public DateOnly? DocumentDate { get; set; }
    public string? Notes { get; set; }
}

public class AddressBookEntry : Record
{
    public string Name { get; set; } = "";
    public string? HouseName { get; set; }
    public string? Category { get; set; }
    public string? Address { get; set; }
    public string? Place { get; set; }
    public string? Phone { get; set; }
    public string? Mobile { get; set; }
    public string? Email { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public string? Notes { get; set; }
}

public class ChronicleEntry : Record
{
    public DateOnly? EventDate { get; set; }
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public DateOnly? EntryDate { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Parish events (legacy `events` and `parish_events`, identical tables); shown in the calendar.</summary>
[Index(nameof(StartDate))]
public class ParishEvent : Record
{
    public DateOnly? StartDate { get; set; }
    public string Title { get; set; } = "";
    public string? EventClass { get; set; }
    public bool Pending { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Parish diary log (legacy `event_sequence`): dated entries optionally about a ward, family or person.</summary>
[Index(nameof(LogDate))]
public class DiaryEntry : Record
{
    public DateOnly? LogDate { get; set; }
    public TimeOnly? LogTime { get; set; }
    public string Title { get; set; } = "";
    public Guid? ClassificationId { get; set; }
    public Guid? WardId { get; set; }
    public Guid? FamilyId { get; set; }
    public Guid? ParishionerId { get; set; }
    public bool Pending { get; set; }
    public string? Notes { get; set; }
}

public class ParishHistoryChapter : Record
{
    public int? SortOrder { get; set; }
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public string? DescriptionMalayalam { get; set; }
    public DateOnly? EntryDate { get; set; }
    public string? Notes { get; set; }
}

public class InformationNote : Record
{
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public int? SortOrder { get; set; }
    public DateOnly? EntryDate { get; set; }
    public string? Notes { get; set; }
}

public class NewsItem : Record
{
    public DateOnly? EventDate { get; set; }
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public string? Notes { get; set; }
}

public class StatisticEntry : Record
{
    public string? Category { get; set; }
    public string Title { get; set; } = "";
    public int? Year { get; set; }
    public int? TotalNo { get; set; }
    public DateOnly? EntryDate { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Help topics (legacy `guide`), optionally tied to a screen key.</summary>
public class GuideTopic : Record
{
    public string? Chapter { get; set; }
    public string? SerialNo { get; set; }
    public string Title { get; set; } = "";
    public string? SubTitle { get; set; }
    public string? ScreenKey { get; set; }
    public string? Content { get; set; }
}

// ============================================================ Activities

/// <summary>Parish general body (Pothuyogam) meetings.</summary>
[Index(nameof(MeetingDate))]
public class GeneralBodyMeeting : Record
{
    public DateOnly? MeetingDate { get; set; }
    public string Title { get; set; } = "";
    public int? ParticipantsCount { get; set; }
    public string? Description { get; set; }
    public string? Decisions { get; set; }
    public string? Notes { get; set; }
}

[Index(nameof(MeetingDate))]
public class WardMeeting : Record
{
    public DateOnly? MeetingDate { get; set; }
    public Guid? WardId { get; set; }
    public string Title { get; set; } = "";
    public string? Venue { get; set; }
    public string? Description { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Attendance at a ward meeting (legacy `participants`).</summary>
[Index(nameof(WardMeetingId))]
public class WardMeetingParticipant : Record
{
    public Guid? WardMeetingId { get; set; }
    public Guid? FamilyId { get; set; }
    public Guid? ParishionerId { get; set; }
    /// <summary>Display name, filled from the person or family.</summary>
    public string Name { get; set; } = "";
    public string? Notes { get; set; }
}

/// <summary>Church events and church functions (legacy `church_events`, `church_functions`).</summary>
[Index(nameof(EventDate))]
public class ChurchEvent : Record
{
    public DateOnly? EventDate { get; set; }
    public string Title { get; set; } = "";
    public string? Kind { get; set; }
    public string? Description { get; set; }
    public string? Notes { get; set; }
}

[Index(nameof(EventDate))]
public class FamilyEvent : Record
{
    public DateOnly? EventDate { get; set; }
    public string Title { get; set; } = "";
    public Guid? FamilyId { get; set; }
    public string? FamilyName { get; set; }
    public string? Description { get; set; }
    public string? Notes { get; set; }
}

[Index(nameof(VisitDate))]
public class OfficialVisit : Record
{
    public DateOnly? VisitDate { get; set; }
    public string Title { get; set; } = "";
    public string? Visitors { get; set; }
    public string? Description { get; set; }
    public string? Notes { get; set; }
}

[Index(nameof(MassDate))]
public class SundayMassEntry : Record
{
    public DateOnly? MassDate { get; set; }
    public string Title { get; set; } = "";
    public string? Ministers { get; set; }
    public decimal? TotalCollection { get; set; }
    public string? Description { get; set; }
    public string? Notes { get; set; }
}

// ============================================================ Administration

/// <summary>Parish offices (legacy `office`): Vicar, Kaikaran (trustee), Sacristan …</summary>
public class ParishOffice : Record
{
    public string Name { get; set; } = "";
    public int? SortOrder { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Office bearers of the parish (legacy `administration`).</summary>
public class OfficeBearer : Record
{
    public Guid? OfficeId { get; set; }
    public string? Title { get; set; }
    public string Name { get; set; } = "";
    public Guid? ParishionerId { get; set; }
    public DateOnly? FromDate { get; set; }
    public DateOnly? ToDate { get; set; }
    public bool FormerMember { get; set; }
    public int? SortOrder { get; set; }
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public string? Notes { get; set; }
}

public class ArchiveClass : Record
{
    public string? Code { get; set; }
    public string Name { get; set; } = "";
    public string? Description { get; set; }
}

public class ArchiveRecord : Record
{
    public string Title { get; set; } = "";
    public Guid? ArchiveClassId { get; set; }
    public DateOnly? ArchiveDate { get; set; }
    public int? Year { get; set; }
    public string? Subject { get; set; }
    public string? PreparedBy { get; set; }
    public string? Content { get; set; }
    public string? Notes { get; set; }
}

public class LetterClass : Record
{
    public string? Code { get; set; }
    public string Name { get; set; } = "";
    public string? Description { get; set; }
}

/// <summary>Inward / outward letter register (legacy `letter`).</summary>
[Index(nameof(LetterDate))]
public class LetterRecord : Record
{
    public string? Direction { get; set; }
    public DateOnly? LetterDate { get; set; }
    public string Subject { get; set; } = "";
    public Guid? LetterClassId { get; set; }
    public string? OurRef { get; set; }
    public string? YourRef { get; set; }
    public string? Sender { get; set; }
    public string? ReplyBy { get; set; }
    public string? FromAddress { get; set; }
    public string? ToAddress { get; set; }
    public string? Opening { get; set; }
    public string? Content { get; set; }
    public string? Closing { get; set; }
    public string? Signature { get; set; }
    public string? Location { get; set; }
    public string? Telephone { get; set; }
    public string? Email { get; set; }
    public string? Enclosures { get; set; }
    public bool Letterhead { get; set; }
    public bool Confidential { get; set; }
    public bool Malayalam { get; set; }
    public string? Notes { get; set; }
}

public class OrderClass : Record
{
    public string? Code { get; set; }
    public string Name { get; set; } = "";
    public string? Description { get; set; }
}

/// <summary>Orders and circulars received (legacy `orders`).</summary>
public class ParishOrder : Record
{
    public string? OrderNo { get; set; }
    public string? SpecialNo { get; set; }
    public string Title { get; set; } = "";
    public Guid? OrderClassId { get; set; }
    public DateOnly? OrderDate { get; set; }
    public string? Subject { get; set; }
    public string? OrderBy { get; set; }
    public string? Content { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Church hierarchy (Pope, Bishop …) with feast days (legacy `hierarchy`).</summary>
public class HierarchyEntry : Record
{
    public int? SortOrder { get; set; }
    public string Title { get; set; } = "";
    public string? Name { get; set; }
    public string? FeastDay { get; set; }
    public string? Description { get; set; }
}

/// <summary>To-do list (legacy `manage_task`).</summary>
[Index(nameof(TaskDate))]
public class ParishTask : Record
{
    public DateOnly? TaskDate { get; set; }
    public TimeOnly? TaskTime { get; set; }
    public string Title { get; set; } = "";
    public string? Category { get; set; }
    public int? Priority { get; set; }
    public string? AssignedTo { get; set; }
    public bool Done { get; set; }
    public bool Suspended { get; set; }
    public string? Notes { get; set; }
}

// ============================================================ Accounts (simple cash book)

/// <summary>Kind of income: subscription, festival, building fund, Sunday collection … (legacy `collection_type` / `collections`).</summary>
public class CollectionType : Record
{
    public string Name { get; set; } = "";
    public string? Frequency { get; set; }
    public decimal? DefaultAmount { get; set; }
    public bool Inactive { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Money received, with a receipt number per financial year (April–March).</summary>
[Index(nameof(ReceiptDate))]
[Index(nameof(FinancialYear), nameof(SerialNo), IsUnique = true)]
[Index(nameof(FamilyId))]
public class CollectionReceipt : Record
{
    public string ReceiptNo { get; set; } = "";
    public string? FinancialYear { get; set; }
    public int SerialNo { get; set; }
    public DateOnly? ReceiptDate { get; set; }
    public Guid? CollectionTypeId { get; set; }
    public Guid? FamilyId { get; set; }
    public Guid? WardId { get; set; }
    public string? ReceivedFrom { get; set; }
    /// <summary>Period paid for, "YYYY-MM" or "YYYY".</summary>
    public string? Period { get; set; }
    public decimal? Amount { get; set; }
    public string? Mode { get; set; }
    public string? PaymentReference { get; set; }
    public bool Cancelled { get; set; }
    public string? Notes { get; set; }
}

public class ExpenseHead : Record
{
    public string Name { get; set; } = "";
    public bool Inactive { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Money paid out, with a voucher number per financial year.</summary>
[Index(nameof(PaymentDate))]
[Index(nameof(FinancialYear), nameof(SerialNo), IsUnique = true)]
public class PaymentVoucher : Record
{
    public string VoucherNo { get; set; } = "";
    public string? FinancialYear { get; set; }
    public int SerialNo { get; set; }
    public DateOnly? PaymentDate { get; set; }
    public Guid? ExpenseHeadId { get; set; }
    public string? PaidTo { get; set; }
    public decimal? Amount { get; set; }
    public string? Mode { get; set; }
    public string? PaymentReference { get; set; }
    public string? Description { get; set; }
    public bool Cancelled { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Monthly ward collection register line (legacy `ward_register`): dues and payment per family per period.</summary>
[Index(nameof(Period))]
[Index(nameof(FamilyId))]
public class WardCollectionEntry : Record
{
    public string? Period { get; set; }
    public Guid? WardId { get; set; }
    public int? WardUnit { get; set; }
    public Guid? FamilyId { get; set; }
    public string HouseName { get; set; } = "";
    public string? HeadOfFamily { get; set; }
    public decimal? AmountDue { get; set; }
    public decimal? AmountPaid { get; set; }
    public decimal? Balance { get; set; }
    public DateOnly? DatePaid { get; set; }
    public string? ReceiptNo { get; set; }
    public int? BookNo { get; set; }
    public int? BookPageNo { get; set; }
    public DateOnly? EntryDate { get; set; }
    public string? Notes { get; set; }
}

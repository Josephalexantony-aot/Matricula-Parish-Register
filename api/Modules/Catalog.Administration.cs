using ParishNext.Api.Data;
using static ParishNext.Api.Modules.FieldType;

namespace ParishNext.Api.Modules;

public static partial class Catalog
{
    static partial void AddAdministration(ModuleRegistry r)
    {
        const string M = "Administration";

        r.Add<OfficeBearer>(new ModuleDef
        {
            Key = "administration", Title = "Administration members", Singular = "Office bearer", Menu = M, Order = 500, Icon = "badge",
            Description = "Vicar, trustees (kaikaran), sacristan, parish council and office staff, current and former.",
            TitleField = "name", SubtitleField = "title", DefaultSort = "sortOrder", DefaultSortDesc = false,
            Fields =
            [
                new("officeId", "Office", Reference) { Ref = "offices", List = true, Filter = true },
                new("title", "Title", Select) { Options = ["Rev. Fr.", "Rev. Sr.", "Bro.", "Mr.", "Mrs.", "Ms.", "Dr."], AllowOther = true, List = true },
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 100 },
                new("parishionerId", "Parishioner", Reference) { Ref = "parishioners", Help = "Link to the person in the parish directory, if a parishioner." },
                new("fromDate", "From", Date) { List = true, Section = "Term" },
                new("toDate", "To", Date) { List = true, Help = "Leave empty while in office." },
                new("formerMember", "Former member", Bool) { Filter = true },
                new("sortOrder", "Display order", Integer),
                new("phone", "Phone", Phone) { List = true, Search = true, Section = "Contact" },
                new("address", "Address", LongText),
                new("notes", "Notes", LongText),
            ],
            Validate = (rec, ctx) =>
            {
                var b = (OfficeBearer)rec;
                if (b.FromDate is { } f && b.ToDate < f) ctx.Error("toDate", "The end date cannot be before the start date.");
                if (b.ToDate is { } t && t <= DateOnly.FromDateTime(DateTime.Today)) b.FormerMember = true;
                return Task.CompletedTask;
            },
        });

        r.Add<ParishOffice>(new ModuleDef
        {
            Key = "offices", Title = "Parish offices", Singular = "Office", Menu = M, Order = 505, Icon = "category",
            TitleField = "name", DefaultSort = "sortOrder", DefaultSortDesc = false,
            Fields =
            [
                new("name", "Office") { Required = true, List = true, Search = true, MaxLength = 200 },
                new("sortOrder", "Display order", Integer) { List = true },
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<LetterRecord>(new ModuleDef
        {
            Key = "letters", Title = "Letters", Singular = "Letter", Menu = M, Order = 510, Icon = "mail",
            Description = "Register of letters received and sent.",
            TitleField = "subject", SubtitleField = "sender", DefaultSort = "letterDate",
            Fields =
            [
                new("direction", "Received / sent", Select) { Options = ["Received", "Sent"], List = true, Filter = true, Section = "Letter" },
                new("letterDate", "Date", Date) { List = true, Filter = true },
                new("subject", "Subject") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("letterClassId", "Classification", Reference) { Ref = "letterClasses", Filter = true },
                new("ourRef", "Our ref.") { Search = true },
                new("yourRef", "Your ref.") { Search = true },
                new("sender", "From (sender)") { List = true, Search = true },
                new("replyBy", "Reply by"),
                new("fromAddress", "From address", LongText) { Section = "Addresses" },
                new("toAddress", "To address", LongText),
                new("opening", "Salutation", Text) { Section = "Content" },
                new("content", "Content", LongText) { Search = true },
                new("closing", "Closing"),
                new("signature", "Signature"),
                new("location", "Place"),
                new("enclosures", "Enclosures"),
                new("telephone", "Telephone", Phone),
                new("email", "E-mail", Email),
                new("letterhead", "Print on letterhead", Bool) { Section = "Options" },
                new("confidential", "Confidential", Bool) { Filter = true },
                new("malayalam", "In Malayalam", Bool),
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<LetterClass>(new ModuleDef
        {
            Key = "letterClasses", Title = "Letter classifications", Singular = "Letter classification", Menu = M, Order = 515, Icon = "category",
            TitleField = "name", SubtitleField = "code", DefaultSort = "code", DefaultSortDesc = false,
            Fields =
            [
                new("code", "Code") { List = true, Search = true, MaxLength = 50 },
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("description", "Description", LongText),
            ],
        });

        r.Add<ParishOrder>(new ModuleDef
        {
            Key = "orders", Title = "Orders & circulars", Singular = "Order", Menu = M, Order = 520, Icon = "gavel",
            Description = "Orders and circulars from the diocese or other authorities. Attach the scan.",
            TitleField = "title", SubtitleField = "orderNo", DefaultSort = "orderDate",
            Fields =
            [
                new("orderNo", "Order No.") { List = true, Search = true, MaxLength = 50 },
                new("specialNo", "Special No.") { Search = true, MaxLength = 50 },
                new("orderDate", "Date", Date) { List = true, Filter = true },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 200 },
                new("orderClassId", "Classification", Reference) { Ref = "orderClasses", Filter = true },
                new("subject", "Subject") { List = true, Search = true },
                new("orderBy", "Issued by") { Search = true },
                new("content", "Content", LongText) { Search = true },
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<OrderClass>(new ModuleDef
        {
            Key = "orderClasses", Title = "Order classifications", Singular = "Order classification", Menu = M, Order = 525, Icon = "category",
            TitleField = "name", SubtitleField = "code", DefaultSort = "code", DefaultSortDesc = false,
            Fields =
            [
                new("code", "Code") { List = true, Search = true, MaxLength = 50 },
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 100 },
                new("description", "Description", LongText),
            ],
        });

        r.Add<ArchiveRecord>(new ModuleDef
        {
            Key = "archives", Title = "Archives", Singular = "Archive record", Menu = M, Order = 530, Icon = "archive",
            TitleField = "title", DefaultSort = "archiveDate",
            Fields =
            [
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 200 },
                new("archiveClassId", "Classification", Reference) { Ref = "archiveClasses", List = true, Filter = true },
                new("archiveDate", "Date", Date) { List = true, Filter = true },
                new("year", "Year", Year) { Filter = true },
                new("subject", "Subject") { Search = true },
                new("preparedBy", "Prepared by") { Search = true },
                new("content", "Content", LongText) { Search = true },
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<ArchiveClass>(new ModuleDef
        {
            Key = "archiveClasses", Title = "Archive classifications", Singular = "Archive classification", Menu = M, Order = 535, Icon = "category",
            TitleField = "name", SubtitleField = "code", DefaultSort = "code", DefaultSortDesc = false,
            Fields =
            [
                new("code", "Code") { List = true, Search = true, MaxLength = 50 },
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 100 },
                new("description", "Description", LongText),
            ],
        });

        r.Add<HierarchyEntry>(new ModuleDef
        {
            Key = "hierarchy", Title = "Church hierarchy", Singular = "Hierarchy entry", Menu = M, Order = 540, Icon = "hierarchy",
            Description = "Pope, Major Archbishop, Bishop … with their feast days.",
            TitleField = "title", SubtitleField = "name", DefaultSort = "sortOrder", DefaultSortDesc = false,
            Fields =
            [
                new("sortOrder", "Order", Integer) { List = true },
                new("title", "Office / title") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("name", "Name") { List = true, Search = true },
                new("feastDay", "Feast day") { List = true, Help = "e.g. 29 June" },
                new("description", "Description", LongText),
            ],
        });

        r.Add<ParishTask>(new ModuleDef
        {
            Key = "tasks", Title = "Tasks", Singular = "Task", Menu = M, Order = 550, Icon = "task",
            Description = "To-do list of the parish office.",
            TitleField = "title", DefaultSort = "taskDate", DefaultSortDesc = false,
            Fields =
            [
                new("taskDate", "Due date", Date) { List = true, Filter = true },
                new("taskTime", "Time", Time),
                new("title", "Task") { Required = true, List = true, Search = true, MaxLength = 200 },
                new("category", "Category") { Search = true, Filter = true },
                new("priority", "Priority", Integer) { Help = "1 = highest" },
                new("assignedTo", "Assigned to") { List = true, Search = true },
                new("done", "Done", Bool) { List = true, Filter = true },
                new("suspended", "On hold", Bool) { Filter = true },
                new("notes", "Notes", LongText),
            ],
        });
    }
}

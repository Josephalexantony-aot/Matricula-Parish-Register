using ParishNext.Api.Data;
using static ParishNext.Api.Modules.FieldType;

namespace ParishNext.Api.Modules;

public static partial class Catalog
{
    public static readonly string[] EventClasses = ["Feast", "Celebration", "Meeting", "Retreat", "Pilgrimage", "Programme", "Other"];

    static partial void AddInformations(ModuleRegistry r)
    {
        const string M = "Informations";

        r.Add<ScannedDocument>(new ModuleDef
        {
            Key = "documents", Title = "Documents", Singular = "Document", Menu = M, Order = 400, Icon = "document",
            Description = "Index of scanned parish documents (register pages, letters). Attach the scans to each record.",
            TitleField = "title", DefaultSort = "createdAt",
            Fields =
            [
                new("classificationId", "Classification", Reference) { Ref = "classifications", List = true, Filter = true },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 200 },
                new("bookNo", "Book No.", Integer) { List = true, Search = true },
                new("bookPage", "Page No.", Integer) { List = true },
                new("documentDate", "Document date", Date) { List = true, Filter = true },
                new("description", "Description", LongText) { Search = true },
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<DocumentClassification>(new ModuleDef
        {
            Key = "classifications", Title = "Classifications", Singular = "Classification", Menu = M, Order = 405, Icon = "category",
            Description = "Classification codes for documents and diary entries, e.g. 1.0 Records, 1.1 Baptism.",
            TitleField = "title", SubtitleField = "code", DefaultSort = "code", DefaultSortDesc = false,
            Fields =
            [
                new("code", "Code") { List = true, Search = true, MaxLength = 50, Help = "Hierarchical code, e.g. 1.0 for a group and 1.1 for an item in it." },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 200 },
                new("classGroup", "Group") { List = true },
                new("notes", "Notes", LongText),
            ],
            Validate = (rec, ctx) =>
            {
                var c = (DocumentClassification)rec;
                if (c.Code is { } code && ctx.Db.Set<DocumentClassification>().Any(x => x.Code == code && x.Id != c.Id))
                    ctx.Error("code", $"Code {code} is already used.");
                return Task.CompletedTask;
            },
        });

        r.Add<ParishEvent>(new ModuleDef
        {
            Key = "parishEvents", Title = "Parish events", Singular = "Event", Menu = M, Order = 410, Icon = "event",
            Description = "Feasts, celebrations and programmes; they appear in the parish calendar.",
            TitleField = "title", DefaultSort = "startDate",
            Fields =
            [
                new("startDate", "Date", Date) { List = true, Filter = true },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 200 },
                new("eventClass", "Type", Select) { Options = EventClasses, AllowOther = true, List = true, Filter = true },
                new("pending", "Pending (not yet done)", Bool) { Filter = true },
                new("notes", "Notes", LongText) { Search = true },
            ],
        });

        r.Add<DiaryEntry>(new ModuleDef
        {
            Key = "diary", Title = "Parish diary", Singular = "Diary entry", Menu = M, Order = 415, Icon = "diary",
            Description = "Day-by-day log (legacy 'event sequence'), optionally about a ward, family or person.",
            TitleField = "title", DefaultSort = "logDate",
            Fields =
            [
                new("logDate", "Date", Date) { List = true, Filter = true },
                new("logTime", "Time", Time),
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 200 },
                new("classificationId", "Classification", Reference) { Ref = "classifications", Filter = true },
                new("wardId", "Ward", Reference) { Ref = "wards", List = true, Filter = true, Section = "About" },
                new("familyId", "Family", Reference) { Ref = "families" },
                new("parishionerId", "Parishioner", Reference) { Ref = "parishioners" },
                new("pending", "Pending", Bool) { Filter = true },
                new("notes", "Notes", LongText) { Search = true },
            ],
        });

        r.Add<ChronicleEntry>(new ModuleDef
        {
            Key = "chronicle", Title = "Chronicle", Singular = "Chronicle entry", Menu = M, Order = 420, Icon = "book",
            Description = "Parish chronicle: notable happenings, in date order.",
            TitleField = "title", DefaultSort = "eventDate",
            Fields =
            [
                new("eventDate", "Date of event", Date) { List = true, Filter = true },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 250 },
                new("description", "Description", LongText) { Search = true },
                new("entryDate", "Entry date", Date),
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<ParishHistoryChapter>(new ModuleDef
        {
            Key = "history", Title = "Parish history", Singular = "History chapter", Menu = M, Order = 425, Icon = "history",
            TitleField = "title", DefaultSort = "sortOrder", DefaultSortDesc = false,
            Fields =
            [
                new("sortOrder", "Chapter No.", Integer) { List = true },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("description", "Text (English)", LongText) { Search = true },
                new("descriptionMalayalam", "Text (Malayalam)", LongText) { Search = true, Malayalam = true },
                new("entryDate", "Entry date", Date) { List = true },
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<InformationNote>(new ModuleDef
        {
            Key = "informations", Title = "Informations", Singular = "Information", Menu = M, Order = 430, Icon = "info",
            Description = "General notices and information pages.",
            TitleField = "title", DefaultSort = "entryDate",
            Fields =
            [
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("entryDate", "Entry date", Date) { List = true, Filter = true },
                new("sortOrder", "Sort order", Integer),
                new("description", "Description", LongText) { Search = true },
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<NewsItem>(new ModuleDef
        {
            Key = "news", Title = "Parish news", Singular = "News item", Menu = M, Order = 435, Icon = "news",
            TitleField = "title", DefaultSort = "eventDate",
            Fields =
            [
                new("eventDate", "Date", Date) { List = true, Filter = true },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 200 },
                new("description", "Description", LongText) { Search = true },
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<StatisticEntry>(new ModuleDef
        {
            Key = "statistics", Title = "Statistics", Singular = "Statistic", Menu = M, Order = 440, Icon = "chart",
            Description = "Yearly figures, e.g. number of baptisms or families per year.",
            TitleField = "title", SubtitleField = "category", DefaultSort = "year",
            Fields =
            [
                new("year", "Year", Year) { List = true, Filter = true },
                new("category", "Category", Select) { Options = ["Families", "Parishioners", "Baptisms", "Marriages", "Deaths", "Confirmations", "Other"], AllowOther = true, List = true, Filter = true },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 200 },
                new("totalNo", "Number", Integer) { List = true },
                new("entryDate", "Entry date", Date),
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<AddressBookEntry>(new ModuleDef
        {
            Key = "addressBook", Title = "Address book", Singular = "Contact", Menu = M, Order = 445, Icon = "contacts",
            Description = "Contacts outside the parish directory: priests, institutions, suppliers …",
            TitleField = "name", SubtitleField = "houseName", DefaultSort = "name", DefaultSortDesc = false,
            Fields =
            [
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 200 },
                new("houseName", "House name") { Search = true },
                new("category", "Category", Select) { Options = ["Priest", "Religious", "Institution", "Official", "Supplier", "Other"], AllowOther = true, List = true, Filter = true },
                new("place", "Place") { List = true, Search = true },
                new("address", "Address", LongText),
                new("phone", "Phone", Phone) { Search = true },
                new("mobile", "Mobile", Phone) { List = true, Search = true },
                new("email", "E-mail", Email),
                new("dateOfBirth", "Date of birth", Date) { NotFuture = true },
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<GuideTopic>(new ModuleDef
        {
            Key = "guide", Title = "Guide (help)", Singular = "Help topic", Menu = M, Order = 450, Icon = "help",
            Description = "Help pages for the parish office, optionally linked to a screen.",
            TitleField = "title", SubtitleField = "chapter", DefaultSort = "serialNo", DefaultSortDesc = false,
            Fields =
            [
                new("chapter", "Chapter") { List = true, Search = true, Filter = true },
                new("serialNo", "Serial No.") { List = true },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 500 },
                new("subTitle", "Sub title"),
                new("screenKey", "Screen", Text) { Help = "Module key of the screen this topic explains, e.g. families." },
                new("content", "Content", LongText) { Search = true },
            ],
        });
    }
}

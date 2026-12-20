using ParishNext.Api.Data;
using static ParishNext.Api.Modules.FieldType;

namespace ParishNext.Api.Modules;

// Institutions menu: institutions & members, convent members, pious organisations & members, Sunday school,
// family groups & members (spec 01-parish-core §8, §9, §14, §15, §16).
public static partial class Catalog
{
    public static readonly string[] InstitutionTypes = ["School", "College", "Hostel", "Convent", "Hospital", "Orphanage", "Old age home", "Nursery"];
    public static readonly string[] PiousOrganizationTypes = ["Youth Association", "Men's Association", "Women's Association", "Children's Association", "Charitable Society", "Prayer Group"];
    public static readonly string[] Prefixes = ["Mr", "Mrs", "Ms", "Sr", "Br", "Fr", "Dr"];

    static partial void AddInstitutions(ModuleRegistry r)
    {
        r.Add<Institution>(new ModuleDef
        {
            Key = "institutions", Title = "Institutions", Singular = "Institution", Menu = "Institutions", Order = 500, Icon = "school",
            TitleField = "name", SubtitleField = "type", DefaultSort = "name", DefaultSortDesc = false,
            Description = "Schools, hostels and other institutions run by or in the parish.",
            Fields =
            [
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("type", "Type", Select) { Options = InstitutionTypes, AllowOther = true, List = true, Filter = true },
                new("administration", "Administration", LongText) { List = true, Search = true, Wide = true },
                new("yearOfEstablishment", "Year of establishment", Year),
                new("phone", "Phone No.", Phone) { List = true, Section = "Contact" },
                new("email", "E-mail", Email),
                new("website", "Website"),
                new("address", "Address", LongText) { Wide = true },
                new("entryDate", "Entry date", Date) { Section = "Other" },
                new("notes", "Notes", LongText) { Wide = true },
            ],
        });

        r.Add<InstitutionMember>(new ModuleDef
        {
            Key = "institutionMembers", Title = "Institution members", Singular = "Institution member", Menu = "Institutions", Order = 505, Icon = "people",
            TitleField = "name", SubtitleField = "familyName", DefaultSort = "name", DefaultSortDesc = false,
            Fields =
            [
                new("institutionId", "Institution", Reference) { Ref = "institutions", Required = true, List = true, Filter = true },
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 250 },
                new("familyName", "Family name") { List = true, Search = true },
                new("parishionerId", "Parishioner", Reference) { Ref = "parishioners", Help = "Link to the parish directory, if a parishioner." },
                new("dateOfBirth", "Date of birth", Date) { NotFuture = true },
                new("joiningDate", "Joining date", Date) { List = true },
                new("feesPaid", "Fees paid", FieldType.Decimal),
                new("phone", "Phone No.", Phone) { List = true, Section = "Contact" },
                new("address", "Address", LongText) { Wide = true },
                new("notes", "Notes", LongText) { Wide = true },
            ],
        });

        r.Add<ConventMember>(new ModuleDef
        {
            Key = "conventMembers", Title = "Convent members", Singular = "Convent member", Menu = "Institutions", Order = 510, Icon = "church",
            TitleField = "name", SubtitleField = "parish", DefaultSort = "name", DefaultSortDesc = false,
            Description = "Sisters living in the convent(s) of this parish.",
            Fields =
            [
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 200 },
                new("dateOfBirth", "Date of birth", Date) { NotFuture = true },
                new("parish", "Home parish") { List = true, Search = true },
                new("firstProfessionDate", "Date of first profession", Date),
                new("finalProfessionDate", "Date of final profession", Date),
                new("fromDate", "In this convent from", Date) { List = true },
                new("toDate", "To") { List = true, Help = "Leave empty while she is here." },
                new("phone", "Phone No.", Phone) { Section = "Feast & contact" },
                new("feastMonth", "Feast month", Select) { Options = Months },
                new("feastDay", "Feast day (day of month)", Integer),
                new("notes", "Notes", LongText) { Wide = true },
            ],
            Validate = (rec, ctx) =>
            {
                var m = (ConventMember)rec;
                if (m.FeastDay is int d && (d < 1 || d > 31)) ctx.Error("feastDay", "Feast day must be between 1 and 31.");
                return Task.CompletedTask;
            },
        });

        r.Add<PiousOrganization>(new ModuleDef
        {
            Key = "piousOrganizations", Title = "Pious organisations", Singular = "Pious organisation", Menu = "Institutions", Order = 520, Icon = "groups",
            TitleField = "name", SubtitleField = "type", DefaultSort = "name", DefaultSortDesc = false,
            Description = "Pious associations of the parish (CML, KCYM, Mathrudeepthi …).",
            Fields =
            [
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("type", "Type", Select) { Options = PiousOrganizationTypes, AllowOther = true, List = true, Filter = true },
                new("administration", "Administration (office bearers)", LongText) { Search = true, Wide = true },
                new("yearOfEstablishment", "Year of establishment", Year) { List = true },
                new("phone", "Phone No.", Phone) { Section = "Contact" },
                new("address", "Address", LongText) { Wide = true },
                new("entryDate", "Entry date", Date) { Section = "Other" },
                new("notes", "Notes", LongText) { Wide = true },
            ],
        });

        r.Add<PiousOrgMember>(new ModuleDef
        {
            Key = "piousOrgMembers", Title = "Pious organisation members", Singular = "Member", Menu = "Institutions", Order = 525, Icon = "people",
            TitleField = "name", DefaultSort = "name", DefaultSortDesc = false,
            Fields =
            [
                new("organizationId", "Organisation", Reference) { Ref = "piousOrganizations", Required = true, List = true, Filter = true },
                new("parishionerId", "Parishioner", Reference) { Ref = "parishioners", Help = "Pick the person; the name is filled in from the directory." },
                new("name", "Name") { List = true, Search = true, MaxLength = 150 },
                new("role", "Role / office") { List = true },
                new("startDate", "From", Date) { List = true },
                new("endDate", "To", Date),
                new("isActive", "Active", Bool) { List = true, Filter = true },
                new("address", "Address", LongText) { Wide = true },
                new("notes", "Notes", LongText) { Wide = true },
            ],
            Validate = (rec, ctx) =>
            {
                var m = (PiousOrgMember)rec;
                if (string.IsNullOrWhiteSpace(m.Name) && m.ParishionerId is null) ctx.Error("name", "Enter a name or pick a parishioner.");
                if (m.EndDate < m.StartDate) ctx.Error("endDate", "The end date is before the start date.");
                return Task.CompletedTask;
            },
            BeforeSave = (rec, ctx) =>
            {
                var m = (PiousOrgMember)rec;
                if (string.IsNullOrWhiteSpace(m.Name) && m.ParishionerId is Guid pid)
                    m.Name = ctx.Db.Parishioners.Where(p => p.Id == pid).Select(p => p.Name).FirstOrDefault() ?? "";
                return Task.CompletedTask;
            },
        });

        r.Add<SundaySchoolStaff>(new ModuleDef
        {
            Key = "sundaySchoolStaff", Title = "Sunday school staff", Singular = "Teacher", Menu = "Institutions", Order = 530, Icon = "school",
            TitleField = "name", SubtitleField = "class", DefaultSort = "name", DefaultSortDesc = false,
            Fields =
            [
                new("prefix", "Prefix", Select) { Options = Prefixes, AllowOther = true },
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 100 },
                new("houseName", "House name") { List = true, Search = true },
                new("parishionerId", "Parishioner", Reference) { Ref = "parishioners" },
                new("class", "Class") { List = true, Filter = true, Section = "Teaching" },
                new("division", "Section / division"),
                new("subject", "Subject"),
                new("qualifications", "Qualifications"),
                new("joiningDate", "Joining date", Date),
                new("dateOfBirth", "Date of birth", Date) { NotFuture = true, Section = "Contact" },
                new("phone", "Phone No.", Phone) { List = true },
                new("address", "Address", LongText) { Wide = true },
                new("notes", "Notes", LongText) { Wide = true },
            ],
        });

        r.Add<SundaySchoolStudent>(new ModuleDef
        {
            Key = "sundaySchoolStudents", Title = "Sunday school students", Singular = "Student", Menu = "Institutions", Order = 535, Icon = "school",
            TitleField = "name", SubtitleField = "houseName", DefaultSort = "name", DefaultSortDesc = false,
            Fields =
            [
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 100 },
                new("baptismName", "Baptism name") { Search = true },
                new("houseName", "House name") { List = true, Search = true },
                new("parishionerId", "Parishioner", Reference) { Ref = "parishioners" },
                new("class", "Class") { List = true, Filter = true, Section = "Class" },
                new("batch", "Batch (year)", Integer) { List = true, Filter = true },
                new("entryDate", "Entry date", Date),
                new("dateOfBirth", "Date of birth", Date) { NotFuture = true, Section = "Family & contact" },
                new("parentsName", "Parents' name"),
                new("parentsPhone", "Parents' phone", Phone),
                new("phone", "Phone No.", Phone),
                new("address", "Address", LongText) { Wide = true },
                new("notes", "Notes", LongText) { Wide = true },
            ],
        });

        r.Add<FamilyGroup>(new ModuleDef
        {
            Key = "familyGroups", Title = "Family groups", Singular = "Family group", Menu = "Institutions", Order = 540, Icon = "groups",
            TitleField = "title", DefaultSort = "title", DefaultSortDesc = false,
            Description = "Any grouping of families or members, e.g. prayer units or subscription groups.",
            Fields =
            [
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("description", "Description", LongText) { List = true, Search = true, Wide = true },
                new("isActive", "Active", Bool) { List = true, Filter = true },
                new("notes", "Notes", LongText) { Wide = true },
            ],
        });

        r.Add<GroupMember>(new ModuleDef
        {
            Key = "groupMembers", Title = "Group members", Singular = "Group member", Menu = "Institutions", Order = 545, Icon = "people",
            TitleField = "name", DefaultSort = "name", DefaultSortDesc = false,
            Fields =
            [
                new("groupId", "Group", Reference) { Ref = "familyGroups", Required = true, List = true, Filter = true },
                new("familyId", "Family", Reference) { Ref = "families", List = true, Filter = true },
                new("parishionerId", "Member", Reference) { Ref = "parishioners", List = true },
                new("name", "Name") { List = true, Search = true, Help = "Filled in from the member or family when left empty." },
                new("receipts", "Receipts (amount)", FieldType.Decimal),
                new("notes", "Notes", LongText) { Wide = true },
            ],
            Validate = (rec, ctx) =>
            {
                var m = (GroupMember)rec;
                if (m.FamilyId is null && m.ParishionerId is null && string.IsNullOrWhiteSpace(m.Name))
                    ctx.Error("familyId", "Pick a family or a member.");
                return Task.CompletedTask;
            },
            BeforeSave = (rec, ctx) =>
            {
                var m = (GroupMember)rec;
                if (!string.IsNullOrWhiteSpace(m.Name)) return Task.CompletedTask;
                if (m.ParishionerId is Guid pid) m.Name = ctx.Db.Parishioners.Where(p => p.Id == pid).Select(p => p.Name).FirstOrDefault() ?? "";
                else if (m.FamilyId is Guid fid) m.Name = ctx.Db.Families.Where(f => f.Id == fid).Select(f => f.Name).FirstOrDefault() ?? "";
                return Task.CompletedTask;
            },
        });
    }
}

using ParishNext.Api.Data;
using static ParishNext.Api.Modules.FieldType;

namespace ParishNext.Api.Modules;

/// <summary>All modules of the application. Each area lives in its own partial file (Catalog.*.cs).</summary>
public static partial class Catalog
{
    public static ModuleRegistry Build()
    {
        var r = new ModuleRegistry();
        AddParish(r);
        AddParishExtra(r);
        AddRegisters(r);
        AddInstitutions(r);
        AddActivities(r);
        AddInformations(r);
        AddAdministration(r);
        AddAccounts(r);
        return r;
    }

    // Each area implements its hook in its own file (Catalog.<Area>.cs).
    static partial void AddParishExtra(ModuleRegistry r);
    static partial void AddInstitutions(ModuleRegistry r);
    static partial void AddActivities(ModuleRegistry r);
    static partial void AddInformations(ModuleRegistry r);
    static partial void AddAdministration(ModuleRegistry r);
    static partial void AddAccounts(ModuleRegistry r);

    /// <summary>Entity types of all modules (used by the DbContext to map them).</summary>
    public static IEnumerable<Type> EntityTypes => Build().All.Select(d => d.EntityType);

    // Shared option lists (values as used by the old system, cleaned up).
    public static readonly string[] BloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
    public static readonly string[] FamilyPositions =
    [
        "Family Head", "Wife", "Husband", "Son", "Daughter", "Father", "Mother", "Son In Law", "Daughter In Law",
        "Grand Son", "Grand Daughter", "Son of Son", "Daughter of Son", "Son of Daughter", "Daughter of Daughter",
        "Brother", "Sister", "Half Brother", "Half Sister", "Wife of Brother", "Brother In Law", "Sister In Law",
        "Father In Law", "Mother In Law", "Grandfather", "Grandmother", "Nephew", "Niece", "Cousin", "Aunty", "Other",
    ];
    public static readonly string[] EducationLevels =
        ["Below SSLC", "SSLC or Equivalent", "+2/HSC", "ITI", "Diploma", "P.D.C", "Graduation", "Post Graduation", "Ph.D"];
    public static readonly string[] Occupations =
    [
        "Agriculture", "Business", "Casual Worker", "Daily Wages", "Domestic Duties", "House Wife", "Teacher", "Student",
        "Govt.Employee", "Pvt.Employee", "Lawyer", "Medical-Physician", "Medical-Nurse etc.", "Driver", "Priest", "Nun",
        "Retired from work", "Unemployed",
    ];
    /// <summary>Pious associations seen in the old "Pious Association Membership" text (spellings normalised).</summary>
    public static readonly string[] PiousAssociationNames =
    [
        "CML", "KCYM", "Mathrudeepthi", "AKCC", "Mission League", "Thirubalasakhyam", "Vincent De Paul", "Yuvadeepthi",
        "Jesus Youth", "Family Apostolate", "Catechism Staff",
    ];
    public static readonly string[] CatechismClasses = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];
    public static readonly string[] Publications = ["Deepika", "Sathyadeepam", "Shalom", "Cherusoonam", "Amma", "Vachanolsavam", "Christeen", "Fiyath"];
    public static readonly string[] HouseNatures = ["Concrete", "Tiled", "Sheet roofed", "Thatched"];
    public static readonly string[] HouseOwnerships = ["Own", "Rented", "Leased", "Quarters"];
    public static readonly string[] Months =
        ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

    private static void AddParish(ModuleRegistry r)
    {
        r.Add<Ward>(new ModuleDef
        {
            Key = "wards", Title = "Parish wards", Singular = "Ward", Menu = "Parish", Order = 30, Icon = "map",
            AllowDelete = true, // admin only; refused while families or other records are still in the ward
            TitleField = "name", DefaultSort = "wardNo", DefaultSortDesc = false,
            Fields =
            [
                new("wardNo", "Ward No.", Integer) { Required = true, List = true, Search = true },
                new("name", "Ward name") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("feastDay", "Feast day") { List = true, Help = "Day and month, e.g. 20 January. Shown on the parish calendar every year." },
                new("administration", "Administration (office bearers)", LongText) { Wide = true },
                new("notes", "Notes", LongText) { Wide = true },
            ],
            Validate = async (rec, ctx) =>
            {
                var w = (Ward)rec;
                if (await Task.FromResult(ctx.Db.Wards.Any(x => x.WardNo == w.WardNo && x.Id != w.Id)))
                    ctx.Error("wardNo", $"Ward number {w.WardNo} already exists.");
                // Store feast days in one form so the calendar can place them.
                if (!string.IsNullOrWhiteSpace(w.FeastDay))
                {
                    if (FeastDays.TryParse(w.FeastDay, out var fm, out var fd)) w.FeastDay = FeastDays.Format(fm, fd);
                    else ctx.Error("feastDay", "Enter the day and month, e.g. 20 January or 20/01.");
                }
            },
        });

        r.Add<Family>(new ModuleDef
        {
            Key = "families", Title = "Families", Singular = "Family", Menu = "Parish", Order = 10, Icon = "family",
            TitleField = "name", SubtitleField = "headPerson", DefaultSort = "familyNo", DefaultSortDesc = false, CustomRoute = "/families",
            Description = "The family register (Athmasthithi). Families are never deleted: mark them transferred instead.",
            Fields =
            [
                new("familyNo", "Athmasthithi No.", Integer) { List = true, Search = true, Section = "Family register", Help = "Family register number. Left empty, the next free number is used." },
                new("registerBookNo", "Athmasthithi book No.", Integer),
                new("registerPageNo", "Athmasthithi page No.", Integer),
                new("name", "Family (house) name") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("nameMalayalam", "Family name in Malayalam") { Search = true, Malayalam = true, MaxLength = 200 },
                new("wardId", "Ward", Reference) { Ref = "wards", List = true, Filter = true },
                new("wardUnit", "Ward unit No.", Integer),
                new("houseNo", "House No.") { Search = true },
                new("registrationYear", "Registration year", Year),
                new("status", "Status", Select) { Options = FamilyStatus.All, List = true, Filter = true },

                new("headPerson", "Official name of head", Text) { List = true, Search = true, Section = "Head of family", Help = "Printed on the Aalmasthithi certificate. Set automatically when a member is marked as head of family." },
                new("headFatherName", "Father of family head") { Search = true },
                new("headMotherName", "Mother of family head") { Search = true },
                new("headSpouseDetails", "Wife/Husband of head: name, diocese, parish, family of father, mother", LongText) { Wide = true, MaxLength = 250 },

                new("place", "Place") { List = true, Search = true, Section = "Address & contact" },
                new("phone", "Phone No.", Phone) { Search = true, Help = "Several numbers can be separated by commas." },
                new("address", "Address, P.O., Pincode", LongText) { Wide = true },
                new("residingFrom", "Residing from") { Help = "Where the family came from / since when (free text)." },
                new("dateOfSeparation", "Date of separation") { Help = "When the family separated from its parent family (usually a year)." },

                new("landInPossession", "Land in possession") { Section = "Family details" },
                new("natureOfHouse", "Nature of house", Select) { Options = HouseNatures, AllowOther = true },
                new("houseOwnership", "House ownership", Select) { Options = HouseOwnerships, AllowOther = true },
                new("christianCategory", "Christian category"),
                new("cultivation", "Cultivation"),
                new("monthlyIncome", "Monthly income", FieldType.Decimal),
                new("subscribedPublications", "Subscribed publications", Select) { Options = Publications, AllowOther = true, Help = "Several can be entered, separated by commas." },
                new("isDalitFamily", "Dalit family", Bool) { Filter = true },
                new("ledgerPageNo", "Ledger page No.", Integer),

                new("notes", "Notes", LongText) { Wide = true, Section = "Notes" },
            ],
            Validate = (rec, ctx) =>
            {
                var f = (Family)rec;
                if (string.IsNullOrEmpty(f.Status)) f.Status = FamilyStatus.Active;
                // The old register has duplicated numbers: only complain when a number is newly entered or changed.
                var changed = ctx.IsNew || !Equals(ctx.Db.Entry(f).Property(x => x.FamilyNo).OriginalValue, f.FamilyNo);
                if (changed && f.FamilyNo is int no && ctx.Db.Families.Any(x => x.FamilyNo == no && x.Id != f.Id))
                    ctx.Error("familyNo", $"Athmasthithi number {no} is already used.");
                if (f.MonthlyIncome < 0) ctx.Error("monthlyIncome", "Monthly income cannot be negative.");
                return Task.CompletedTask;
            },
            BeforeSave = (rec, ctx) =>
            {
                var f = (Family)rec;
                // New families get the next free family number unless one was entered.
                if (ctx.IsNew && f.FamilyNo is null) f.FamilyNo = (ctx.Db.Families.Max(x => (int?)x.FamilyNo) ?? 0) + 1;
                return Task.CompletedTask;
            },
        });

        r.Add<Parishioner>(new ModuleDef
        {
            Key = "parishioners", Title = "Parishioners", Singular = "Parishioner", Menu = "Parish", Order = 20, Icon = "person",
            TitleField = "name", SubtitleField = "familyPosition", DefaultSort = "name", DefaultSortDesc = false, CustomRoute = "/parishioners",
            Fields =
            [
                new("familyId", "Family", Reference) { Ref = "families", List = true, Filter = true, Section = "Person", Help = "To move this member to another family, choose the new family here." },
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 100 },
                new("baptismalName", "Baptismal name") { Search = true, MaxLength = 100 },
                new("nameMalayalam", "Name in Malayalam") { Search = true, Malayalam = true, MaxLength = 200 },
                new("gender", "Gender", Sex) { Required = true, List = true, Filter = true },
                new("familyPosition", "Family position (relation to head)", Select) { Options = FamilyPositions, AllowOther = true, List = true },
                new("isFamilyHead", "Head of family", Bool) { Filter = true, Help = "Marking a member as head clears the mark on the other members and updates the family's head name." },
                new("sortOrder", "Order in family", Integer) { Help = "Position in the family list (1 = first)." },
                new("dateOfBirth", "Date of birth", Date) { NotFuture = true, List = true },
                new("fatherName", "Name of father") { Search = true },
                new("motherName", "Name of mother") { Search = true },
                new("isMarried", "Married", Bool) { Filter = true },
                new("spouseName", "Name of husband/wife") { Search = true },
                new("status", "Status", Select) { Options = PersonStatus.All, List = true, Filter = true },

                new("baptismDate", "Baptism", Date) { NotFuture = true, Section = "Sacraments" },
                new("holyCommunionDate", "First Holy Communion", Date) { NotFuture = true },
                new("confirmationDate", "Confirmation", Date) { NotFuture = true },
                new("marriageDate", "Marriage", Date) { NotFuture = true },
                new("ordinationDate", "Date of ordination / profession", Date) { NotFuture = true, Help = "For priests and religious." },

                new("piousAssociations", "Pious association membership", Select) { Options = PiousAssociationNames, AllowOther = true, Search = true, Section = "Parish life", Help = "Several can be entered, separated by commas." },
                new("religiousStudy", "Religious study (catechism class)", Select) { Options = CatechismClasses, AllowOther = true },
                new("parishDuties", "Parish duties"),
                new("representsFamily", "Represents family", Bool),
                new("needsAttention", "Needs attention (UOR)", Bool) { Filter = true },
                new("marriedAndResiding", "Married & residing here", Bool) { Help = "Old-system flag, labelled \"Divorced\" in one old screen and \"Married and reside\" in another. Meaning to be confirmed." },

                new("mobile", "Mobile No.", Phone) { List = true, Search = true, Section = "Contact, education & work" },
                new("phone", "Phone No.", Phone) { Search = true },
                new("email", "E-mail", Email),
                new("presentAddress", "Present address (if living away)", LongText) { Wide = true },
                new("education", "Education", Select) { Options = EducationLevels, AllowOther = true, Filter = true },
                new("occupation", "Occupation", Select) { Options = Occupations, AllowOther = true, Search = true },
                new("place", "Place of work / study"),
                new("bloodGroup", "Blood group", Select) { Options = BloodGroups, Filter = true },

                new("deathDetails", "Death details", LongText) { Section = "Notes" },
                new("notes", "Notes", LongText) { Wide = true },
            ],
            Validate = (rec, ctx) =>
            {
                var p = (Parishioner)rec;
                if (string.IsNullOrEmpty(p.Status)) p.Status = PersonStatus.Active;
                if (ctx.IsNew && p.FamilyId is null) ctx.Error("familyId", "Choose the family this person belongs to.");
                if (p.DateOfBirth is { } dob)
                {
                    if (p.BaptismDate < dob) ctx.Error("baptismDate", "Baptism cannot be before the date of birth.");
                    if (p.HolyCommunionDate < dob) ctx.Error("holyCommunionDate", "First Holy Communion cannot be before the date of birth.");
                    if (p.ConfirmationDate < dob) ctx.Error("confirmationDate", "Confirmation cannot be before the date of birth.");
                    if (p.MarriageDate < dob) ctx.Error("marriageDate", "Marriage cannot be before the date of birth.");
                    if (p.OrdinationDate < dob) ctx.Error("ordinationDate", "Ordination / profession cannot be before the date of birth.");
                }
                if (p.MarriageDate is not null) p.IsMarried = true;
                return Task.CompletedTask;
            },
            BeforeSave = (rec, ctx) =>
            {
                var p = (Parishioner)rec;
                if (!p.IsFamilyHead || p.FamilyId is not Guid familyId) return Task.CompletedTask;
                // One head per family: clear the mark on the others and keep the family's head name in step.
                foreach (var o in ctx.Db.Parishioners.Where(x => x.FamilyId == familyId && x.Id != p.Id && x.IsFamilyHead).ToList())
                    o.IsFamilyHead = false;
                var family = ctx.Db.Families.FirstOrDefault(x => x.Id == familyId);
                if (family is not null && family.HeadPerson != p.Name) family.HeadPerson = p.Name;
                if (string.IsNullOrWhiteSpace(p.FamilyPosition)) p.FamilyPosition = "Family Head";
                return Task.CompletedTask;
            },
        });
    }

    static partial void AddRegistersExtra(ModuleRegistry r);

    /// <summary>All sacrament registers live in Catalog.Registers.cs.</summary>
    private static void AddRegisters(ModuleRegistry r) => AddRegistersExtra(r);
}

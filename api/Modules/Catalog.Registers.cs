using System.Globalization;
using System.Linq.Expressions;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using ParishNext.Api.Data;
using static ParishNext.Api.Modules.FieldType;

namespace ParishNext.Api.Modules;

// Sacrament registers (docs/legacy/02-registers-certificates.md §2, rules from §5; developer note: docs/build/registers.md).
// Legacy had no required fields and no side effects: register saves never change parishioners or families.
public static partial class Catalog
{
    static partial void AddRegistersExtra(ModuleRegistry r)
    {
        // Menu order as the legacy Registers page: Christian Initiation, Baptism, Holy Communion, Confirmation,
        // Betrothal, Marriage, Death, Family Tomb, Transfer.
        AddInitiations(r);
        AddBaptisms(r);
        AddCommunions(r);
        AddConfirmations(r);
        AddBetrothals(r);
        AddMarriages(r);
        AddDeaths(r);
        AddTombs(r);
        AddTransfers(r);
    }

    // ------------------------------------------------------------------ shared field blocks

    private const string RegNoHelp = "Free text. Left empty on a new entry, the next number of the year is assigned (e.g. 8/2026).";

    private static FieldDef[] RegisterBlock(string label = "Registration No.") =>
    [
        new("registrationNo", label) { List = true, Search = true, Section = "Register", Help = RegNoHelp, MaxLength = 50 },
        new("bookNo", "Book No.", Integer),
        new("pageNo", "Page No."),
    ];

    private static FieldDef PersonLink() =>
        new("parishionerId", "Parishioner", Reference) { Ref = "parishioners", Help = "Link to the person in the parish directory, if they are a parishioner." };

    private static FieldDef FamilyLink(bool list = false) =>
        new("familyId", "Family", Reference) { Ref = "families", Filter = true, List = list };

    /// <summary>Groom / bride block of the two-party registers (keys "groom…" / "bride…").</summary>
    private static IEnumerable<FieldDef> PartyBlock(string side, string heading, bool betrothal)
    {
        var p = side.ToLowerInvariant();
        var who = side == "Groom" ? "Groom" : "Bride";
        yield return new($"{p}ParishionerId", $"{who} (parishioner)", Reference) { Ref = "parishioners", Section = heading, Help = "Link to the parish directory, if a parishioner." };
        yield return new($"{p}FamilyId", $"{who}'s family", Reference) { Ref = "families", Help = "The family before the marriage." };
        yield return new($"{p}HouseName", $"{who} house name") { Search = true };
        yield return new($"{p}BaptismName", $"{who} baptism name") { Search = true };
        yield return new($"{p}CivilName", $"{who} civil name") { Search = true };
        yield return new($"{p}FatherName", $"{who} name of father");
        yield return new($"{p}MotherName", $"{who} name of mother");
        yield return new($"{p}Parish", $"{who} parish") { Search = true };
        yield return new($"{p}Diocese", $"{who} diocese");
        yield return new($"{p}DateOfBirth", $"{who} date of birth", Date) { NotFuture = true };
        yield return new($"{p}DateOfBaptism", $"{who} date of baptism", Date) { NotFuture = true };
        if (betrothal)
        {
            yield return new($"{p}ConfirmationDate", $"{who} confirmation date") { Help = "Free text (dd/mm/yyyy)." };
            yield return new($"{p}PlaceOfBaptism", $"{who} place of baptism");
        }
    }

    // ------------------------------------------------------------------ registers

    private static void AddInitiations(ModuleRegistry r) => r.Add<InitiationRecord>(new ModuleDef
    {
        Key = "initiations", Title = "Christian Initiation register", Singular = "Christian Initiation record", Menu = "Registers", AllowDelete = true, Order = 110, Icon = "initiation",
        Description = "Combined register of baptism, first communion and confirmation (Syro-Malabar format).",
        TitleField = "title", SubtitleField = "houseName", DefaultSort = "dateOfBaptism",
        Fields =
        [
            .. RegisterBlock("Register No."),
            new("title", "Name") { ReadOnly = true, Help = "Civil name (baptism name), filled in on save." },
            PersonLink(), FamilyLink(),
            new("houseName", "Family name") { List = true, Search = true, Section = "Child" },
            new("baptismName", "Baptismal name") { Search = true },
            new("civilName", "Civil name") { Search = true },
            new("gender", "Gender", Sex) { Filter = true },
            new("dateOfBirth", "Date of birth", Date) { NotFuture = true },
            new("placeOfBirth", "Place of birth"),
            new("dateOfBaptism", "Date of baptism", Date) { NotFuture = true, List = true, Filter = true },
            new("panchayat", "Panchayat / Municipality"),
            new("panchayatRegNo", "Panchayat birth reg. No."),
            new("addressHouseName", "House name", Text) { Section = "Address" },
            new("addressPlace", "Place"),
            new("pinCode", "PIN code"),
            new("district", "District"),
            new("state", "State"),
            new("country", "Country"),
            new("fatherName", "Name of father") { Search = true, Section = "Father" },
            new("fatherBaptismalName", "Baptismal name of father"),
            new("fatherFamilyName", "Family name of father"),
            new("fatherTitle", "Title of father"),
            new("fatherProfession", "Profession of father"),
            new("fatherReligion", "Religion of father"),
            new("fatherBornOn", "Father born on", Date) { NotFuture = true },
            new("fatherBornAt", "Father born at"),
            new("fatherBaptisedAt", "Father baptised at"),
            new("motherName", "Name of mother") { Search = true, Section = "Mother" },
            new("motherBaptismalName", "Baptismal name of mother"),
            new("motherFamilyName", "Family name of mother"),
            new("motherTitle", "Title of mother"),
            new("motherProfession", "Profession of mother"),
            new("motherReligion", "Religion of mother"),
            new("motherBornOn", "Mother born on", Date) { NotFuture = true },
            new("motherBornAt", "Mother born at"),
            new("motherBaptisedAt", "Mother baptised at"),
            new("godfatherName", "Name of godfather") { Section = "Godparents" },
            new("godfatherFamilyName", "Family name of godfather"),
            new("godfatherParish", "Parish of godfather"),
            new("godmotherName", "Name of godmother"),
            new("godmotherFamilyName", "Family name of godmother"),
            new("godmotherParish", "Parish of godmother"),
            new("minister", "Minister") { Section = "Sacraments" },
            new("designationPlace", "Designation & place of minister"),
            new("baptisedAt", "Baptised at"),
            new("parish", "Parish"),
            new("diocese", "Diocese"),
            new("fromOtherParish", "From other parish"),
            new("vicar", "Vicar"),
            new("holyCommunionInfo", "Holy communion date") { Help = "Free text." },
            new("confirmationInfo", "Confirmation date") { Help = "Free text." },
            new("remarks", "Remarks", LongText) { Wide = true, Section = "Remarks" },
        ],
        Validate = RegisterValidate<InitiationRecord>((x, ctx) =>
        {
            RequireName(ctx, x.BaptismName, x.CivilName, "baptismName");
            NotBefore(ctx, "dateOfBaptism", x.DateOfBaptism, x.DateOfBirth, "Date of baptism", "the date of birth");
        }),
        BeforeSave = RegisterBeforeSave<InitiationRecord>(x => x.DateOfBaptism, x => x.Title = PersonTitle(x.CivilName, x.BaptismName)),
    });

    private static void AddBaptisms(ModuleRegistry r) => r.Add<BaptismRecord>(new ModuleDef
    {
        Key = "baptisms", Title = "Baptism register", Singular = "Baptism record", Menu = "Registers", AllowDelete = true, Order = 120, Icon = "water",
        TitleField = "baptismName", SubtitleField = "houseName", DefaultSort = "dateOfBaptism",
        Fields =
        [
            .. RegisterBlock(),
            PersonLink(), FamilyLink(),
            new("houseName", "House name") { List = true, Search = true, Section = "Child" },
            new("baptismName", "Baptism name") { Required = true, List = true, Search = true },
            new("petName", "Civil name") { List = true, Search = true, Help = "Civil (official) name." },
            new("gender", "Gender", Sex) { List = true, Filter = true },
            new("dateOfBirth", "Date of birth", Date) { NotFuture = true },
            new("placeOfBirth", "Place of birth"),
            new("fatherName", "Name of father") { Search = true },
            new("motherName", "Name of mother") { Search = true },
            new("parish", "Parish"),
            new("diocese", "Diocese"),
            new("dateOfBaptism", "Date of baptism", Date) { NotFuture = true, List = true, Filter = true, Section = "Baptism" },
            new("baptisedAt", "Place of baptism"),
            new("baptisedBy", "Baptised by"),
            new("godfather", "Godfather (name, house name, parish)") { Search = true },
            new("godmother", "Godmother (name, house name, parish)") { Search = true },
            new("vicar", "Vicar"),
            new("fromOtherParish", "From other parish"),
            new("confirmationInfo", "Confirmation date") { Section = "Later sacraments & remarks", Help = "Free text." },
            new("holyCommunionInfo", "Holy communion date") { Help = "Free text." },
            new("remarks", "Remarks", LongText) { Wide = true, Help = "Marginal notes (e.g. marriage) are kept here." },
        ],
        Validate = RegisterValidate<BaptismRecord>((x, ctx) =>
            NotBefore(ctx, "dateOfBaptism", x.DateOfBaptism, x.DateOfBirth, "Date of baptism", "the date of birth")),
        BeforeSave = RegisterBeforeSave<BaptismRecord>(x => x.DateOfBaptism, null),
    });

    private static void AddCommunions(ModuleRegistry r) => r.Add<HolyCommunionRecord>(new ModuleDef
    {
        Key = "communions", Title = "Holy Communion register", Singular = "Holy Communion record", Menu = "Registers", AllowDelete = true, Order = 130, Icon = "communion",
        TitleField = "title", SubtitleField = "houseName", DefaultSort = "dateOfCommunion",
        Fields =
        [
            .. RegisterBlock(),
            new("title", "Name") { ReadOnly = true, Help = "Civil name (baptism name), filled in on save." },
            PersonLink(), FamilyLink(),
            new("houseName", "House name") { List = true, Search = true, Section = "Person" },
            new("baptismName", "Baptism name") { Search = true },
            new("civilName", "Civil name") { Search = true },
            new("gender", "Gender", Sex) { Filter = true },
            new("fatherName", "Name of father") { Search = true },
            new("motherName", "Name of mother") { Search = true },
            new("parish", "Parish"),
            new("diocese", "Diocese"),
            new("dateOfBaptism", "Date of baptism", Date) { NotFuture = true },
            new("dateOfCommunion", "Date of holy communion", Date) { NotFuture = true, List = true, Filter = true, Section = "Holy Communion" },
            new("placeOfCommunion", "Place of holy communion"),
            new("minister", "Minister"),
            new("celebrant", "Celebrant"),
            new("vicar", "Vicar"),
            new("remarks", "Remarks", LongText) { Wide = true },
        ],
        Validate = RegisterValidate<HolyCommunionRecord>((x, ctx) =>
        {
            RequireName(ctx, x.BaptismName, x.CivilName, "civilName");
            NotBefore(ctx, "dateOfCommunion", x.DateOfCommunion, x.DateOfBaptism, "Date of holy communion", "the date of baptism");
        }),
        BeforeSave = RegisterBeforeSave<HolyCommunionRecord>(x => x.DateOfCommunion, x => x.Title = PersonTitle(x.CivilName, x.BaptismName)),
    });

    private static void AddConfirmations(ModuleRegistry r) => r.Add<ConfirmationRecord>(new ModuleDef
    {
        Key = "confirmations", Title = "Confirmation register", Singular = "Confirmation record", Menu = "Registers", AllowDelete = true, Order = 140, Icon = "confirmation",
        TitleField = "title", SubtitleField = "houseName", DefaultSort = "dateOfConfirmation",
        Fields =
        [
            .. RegisterBlock(),
            new("title", "Name") { ReadOnly = true, Help = "Civil name (baptism name), filled in on save." },
            PersonLink(), FamilyLink(),
            new("houseName", "House name") { List = true, Search = true, Section = "Person" },
            new("baptismName", "Baptism name") { Search = true },
            new("civilName", "Civil name") { Search = true },
            new("gender", "Gender", Sex) { Filter = true },
            new("fatherName", "Name of father") { Search = true },
            new("motherName", "Name of mother") { Search = true },
            new("parish", "Parish"),
            new("diocese", "Diocese"),
            new("dateOfBirth", "Date of birth", Date) { NotFuture = true },
            new("dateOfBaptism", "Date of baptism", Date) { NotFuture = true },
            new("dateOfConfirmation", "Date of confirmation", Date) { NotFuture = true, List = true, Filter = true, Section = "Confirmation" },
            new("placeOfConfirmation", "Place of confirmation"),
            new("minister", "Minister"),
            new("godparent", "Name of godfather / godmother") { Search = true },
            new("vicar", "Vicar"),
            new("fromOtherParish", "From other parish"),
            new("remarks", "Remarks", LongText) { Wide = true },
        ],
        Validate = RegisterValidate<ConfirmationRecord>((x, ctx) =>
        {
            RequireName(ctx, x.BaptismName, x.CivilName, "civilName");
            NotBefore(ctx, "dateOfBaptism", x.DateOfBaptism, x.DateOfBirth, "Date of baptism", "the date of birth");
            NotBefore(ctx, "dateOfConfirmation", x.DateOfConfirmation, x.DateOfBirth, "Date of confirmation", "the date of birth");
            NotBefore(ctx, "dateOfConfirmation", x.DateOfConfirmation, x.DateOfBaptism, "Date of confirmation", "the date of baptism");
        }),
        BeforeSave = RegisterBeforeSave<ConfirmationRecord>(x => x.DateOfConfirmation, x => x.Title = PersonTitle(x.CivilName, x.BaptismName)),
    });

    private static void AddBetrothals(ModuleRegistry r) => r.Add<BetrothalRecord>(new ModuleDef
    {
        Key = "betrothals", Title = "Betrothal register", Singular = "Betrothal record", Menu = "Registers", AllowDelete = true, Order = 150, Icon = "rings",
        Description = "Betrothals, including one-sided NOC (Form A) entries where only one party is filled in.",
        TitleField = "title", DefaultSort = "dateOfBetrothal",
        Fields =
        [
            .. RegisterBlock(),
            new("title", "Couple") { ReadOnly = true, Help = "Groom & bride, filled in on save." },
            .. PartyBlock("Groom", "Bridegroom", betrothal: true),
            .. PartyBlock("Bride", "Bride", betrothal: true),
            new("dateOfBetrothal", "Date of betrothal", Date) { List = true, Filter = true, Section = "Betrothal", Help = "For a Form A NOC entry: the proposed date." },
            new("placeOfBetrothal", "Place of betrothal"),
            new("minister", "Minister"),
            new("witness1", "Witness 1", LongText) { Help = "Diocese, parish, house name, name of father, name." },
            new("witness2", "Witness 2", LongText) { Help = "Diocese, parish, house name, name of father, name." },
            new("dateOfBanns", "Date of banns") { Help = "Free text; several dates may be listed." },
            new("proposedMarriagePlace", "Proposed marriage place"),
            new("proposedMarriageDate", "Proposed marriage date") { Help = "Free text." },
            new("permissionDetails", "Details of permission / dispensation", LongText) { Wide = true },
            new("vicar", "Vicar"),
            new("remarks", "Remarks", LongText) { Wide = true },
        ],
        Validate = RegisterValidate<BetrothalRecord>((x, ctx) =>
        {
            if (ctx.IsNew && Blank(x.GroomBaptismName, x.GroomCivilName, x.BrideBaptismName, x.BrideCivilName))
                ctx.Error("groomCivilName", "Enter the name (baptism or civil) of at least one party.");
            NotBefore(ctx, "groomDateOfBaptism", x.GroomDateOfBaptism, x.GroomDateOfBirth, "Groom date of baptism", "his date of birth");
            NotBefore(ctx, "brideDateOfBaptism", x.BrideDateOfBaptism, x.BrideDateOfBirth, "Bride date of baptism", "her date of birth");
            NotBefore(ctx, "dateOfBetrothal", x.DateOfBetrothal, x.GroomDateOfBirth, "Date of betrothal", "the groom's date of birth");
            NotBefore(ctx, "dateOfBetrothal", x.DateOfBetrothal, x.BrideDateOfBirth, "Date of betrothal", "the bride's date of birth");
        }),
        BeforeSave = RegisterBeforeSave<BetrothalRecord>(x => x.DateOfBetrothal,
            x => x.Title = CoupleTitle(x.GroomCivilName, x.GroomBaptismName, x.BrideCivilName, x.BrideBaptismName)),
    });

    private static void AddMarriages(ModuleRegistry r) => r.Add<MarriageRecord>(new ModuleDef
    {
        Key = "marriages", Title = "Marriage register", Singular = "Marriage record", Menu = "Registers", AllowDelete = true, Order = 160, Icon = "marriage",
        TitleField = "title", SubtitleField = "placeOfMarriage", DefaultSort = "dateOfMarriage",
        Fields =
        [
            .. RegisterBlock(),
            new("familySlNo", "Family Sl. No.", Integer),
            new("title", "Couple") { ReadOnly = true, Help = "Groom & bride, filled in on save." },
            .. PartyBlock("Groom", "Bridegroom", betrothal: false),
            .. PartyBlock("Bride", "Bride", betrothal: false),
            new("dateOfMarriage", "Date of marriage", Date) { NotFuture = true, List = true, Filter = true, Section = "Marriage" },
            new("placeOfMarriage", "Place of marriage") { List = true, Search = true },
            new("blessedBy", "Blessed by (minister)"),
            new("celebrants", "Celebrants"),
            new("vicar", "Vicar"),
            new("witness1", "Witness 1", LongText),
            new("witness2", "Witness 2", LongText),
            new("dateOfBetrothal", "Date of betrothal", Date) { NotFuture = true },
            new("fromOtherParish", "From other parish"),
            new("conversion", "Conversion"),
            new("remarks", "Remarks", LongText) { Wide = true },
        ],
        Validate = RegisterValidate<MarriageRecord>((x, ctx) =>
        {
            if (ctx.IsNew && Blank(x.GroomBaptismName, x.GroomCivilName, x.BrideBaptismName, x.BrideCivilName))
                ctx.Error("groomCivilName", "Enter the name (baptism or civil) of at least one party.");
            NotBefore(ctx, "groomDateOfBaptism", x.GroomDateOfBaptism, x.GroomDateOfBirth, "Groom date of baptism", "his date of birth");
            NotBefore(ctx, "brideDateOfBaptism", x.BrideDateOfBaptism, x.BrideDateOfBirth, "Bride date of baptism", "her date of birth");
            NotBefore(ctx, "dateOfMarriage", x.DateOfMarriage, x.GroomDateOfBirth, "Date of marriage", "the groom's date of birth");
            NotBefore(ctx, "dateOfMarriage", x.DateOfMarriage, x.BrideDateOfBirth, "Date of marriage", "the bride's date of birth");
            NotBefore(ctx, "dateOfMarriage", x.DateOfMarriage, x.DateOfBetrothal, "Date of marriage", "the date of betrothal");
        }),
        BeforeSave = RegisterBeforeSave<MarriageRecord>(x => x.DateOfMarriage,
            x => x.Title = CoupleTitle(x.GroomCivilName, x.GroomBaptismName, x.BrideCivilName, x.BrideBaptismName)),
    });

    private static void AddDeaths(ModuleRegistry r) => r.Add<DeathRecord>(new ModuleDef
    {
        Key = "deaths", Title = "Death register", Singular = "Death record", Menu = "Registers", AllowDelete = true, Order = 170, Icon = "cross",
        TitleField = "title", SubtitleField = "houseName", DefaultSort = "dateOfDeath",
        Fields =
        [
            .. RegisterBlock(),
            new("title", "Name") { ReadOnly = true, Help = "Civil name (baptism name), filled in on save." },
            PersonLink(), FamilyLink(),
            new("houseName", "House name") { List = true, Search = true, Section = "Deceased" },
            new("baptismName", "Baptism name") { Search = true },
            new("civilName", "Civil name") { Search = true },
            new("gender", "Gender", Sex) { Filter = true },
            new("fatherName", "Name of father") { Search = true },
            new("motherName", "Name of mother") { Search = true },
            new("spouseName", "Name of husband or wife") { Search = true },
            new("parish", "Parish"),
            new("diocese", "Diocese"),
            new("dateOfBirth", "Date of birth", Date) { NotFuture = true },
            new("fromOtherParish", "From other parish", Bool),
            new("dateOfDeath", "Date of death", Date) { NotFuture = true, List = true, Filter = true, Section = "Death & funeral" },
            new("causeOfDeath", "Cause of death"),
            new("dateOfFuneral", "Date of funeral", Date) { NotFuture = true, List = true },
            new("funeralPlace", "Place of funeral"),
            new("minister", "Minister"),
            new("vicar", "Vicar"),
            new("remarks", "Remarks", LongText) { Wide = true },
        ],
        Validate = RegisterValidate<DeathRecord>((x, ctx) =>
        {
            RequireName(ctx, x.BaptismName, x.CivilName, "civilName");
            NotBefore(ctx, "dateOfDeath", x.DateOfDeath, x.DateOfBirth, "Date of death", "the date of birth");
            NotBefore(ctx, "dateOfFuneral", x.DateOfFuneral, x.DateOfDeath, "Date of funeral", "the date of death");
        }),
        BeforeSave = RegisterBeforeSave<DeathRecord>(x => x.DateOfDeath, x => x.Title = PersonTitle(x.CivilName, x.BaptismName)),
    });

    private static void AddTombs(ModuleRegistry r) => r.Add<FamilyTombRecord>(new ModuleDef
    {
        Key = "tombs", Title = "Family Tomb register", Singular = "Family tomb", Menu = "Registers", AllowDelete = true, Order = 180, Icon = "tomb",
        TitleField = "familyName", SubtitleField = "tombNo", DefaultSort = "registrationDate",
        Fields =
        [
            new("registrationDate", "Registration date", Date) { NotFuture = true, List = true, Filter = true, Section = "Tomb" },
            new("orderNo", "Order No.") { List = true, Search = true, Help = "Number of the order (Orders register) for this tomb." },
            new("tombNo", "Tomb No.") { List = true, Search = true },
            new("familyId", "Family", Reference) { Ref = "families", Filter = true },
            new("familyName", "Family name") { Required = true, List = true, Search = true },
            new("feePaidBy", "Fee paid by") { Section = "Fee" },
            new("ownershipFee", "Ownership fee paid", FieldType.Decimal),
            new("paidOn", "Paid on", Date) { NotFuture = true },
            new("burialDetails", "Burial details", LongText) { Wide = true, Section = "Burials" },
            new("membersToBeBuried", "Members to be buried", LongText) { Wide = true },
            new("remarks", "Remarks", LongText) { Wide = true },
        ],
        Validate = (rec, ctx) =>
        {
            var x = (FamilyTombRecord)rec;
            if (x.OwnershipFee < 0) ctx.Error("ownershipFee", "The fee cannot be negative.");
            return Task.CompletedTask;
        },
    });

    private static void AddTransfers(ModuleRegistry r) => r.Add<TransferRecord>(new ModuleDef
    {
        Key = "transfers", Title = "Transfer register", Singular = "Transfer record", Menu = "Registers", AllowDelete = true, Order = 190, Icon = "transfer",
        Description = "Families leaving the parish. Saving an entry does not change the family's or members' status.",
        TitleField = "familyName", SubtitleField = "headOfFamily", DefaultSort = "dateOfTransfer",
        Fields =
        [
            .. RegisterBlock(),
            new("familyId", "Family", Reference) { Ref = "families", Filter = true, Section = "Family" },
            new("familyName", "Family name") { Required = true, List = true, Search = true },
            new("headOfFamily", "Head of family") { List = true, Search = true },
            new("ward", "Ward"),
            new("membersNames", "Members transferred", LongText) { Wide = true, Search = true, Help = "Name (baptismal name), … — prefilled with the members whose status is Transferred out." },
            new("dateOfTransfer", "Date of transfer", Date) { NotFuture = true, List = true, Filter = true, Section = "Transfer" },
            new("fromParish", "From parish"),
            new("fromDiocese", "From diocese"),
            new("toParish", "To parish") { List = true, Search = true },
            new("toDiocese", "To diocese"),
            new("remarks", "Remarks", LongText) { Wide = true },
        ],
        Validate = RegisterValidate<TransferRecord>(null),
        BeforeSave = RegisterBeforeSave<TransferRecord>(x => x.DateOfTransfer, null),
    });

    // ------------------------------------------------------------------ shared rules

    private static bool Blank(params string?[] values) => values.All(string.IsNullOrWhiteSpace);

    /// <summary>New entries need a name; imported incomplete rows stay editable.</summary>
    private static void RequireName(ModuleContext ctx, string? baptismName, string? civilName, string field)
    {
        if (ctx.IsNew && Blank(baptismName, civilName)) ctx.Error(field, "Enter the baptism name or the civil name.");
    }

    private static void NotBefore(ModuleContext ctx, string field, DateOnly? date, DateOnly? earliest, string label, string what)
    {
        if (date is { } d && earliest is { } e && d < e) ctx.Error(field, $"{label} cannot be before {what}.");
    }

    /// <summary>"Civil name (Baptism name)" — the legacy list format.</summary>
    public static string PersonTitle(string? civil, string? baptism)
    {
        civil = civil?.Trim(); baptism = baptism?.Trim();
        if (string.IsNullOrEmpty(civil)) return string.IsNullOrEmpty(baptism) ? "(no name)" : baptism;
        return string.IsNullOrEmpty(baptism) || string.Equals(civil, baptism, StringComparison.OrdinalIgnoreCase) ? civil : $"{civil} ({baptism})";
    }

    /// <summary>"Groom &amp; Bride"; a one-sided (NOC) entry shows only the party that is filled in.</summary>
    public static string CoupleTitle(string? groomCivil, string? groomBaptism, string? brideCivil, string? brideBaptism)
    {
        var g = Blank(groomCivil, groomBaptism) ? null : PersonTitle(groomCivil, groomBaptism);
        var b = Blank(brideCivil, brideBaptism) ? null : PersonTitle(brideCivil, brideBaptism);
        return g is not null && b is not null ? $"{g} & {b}" : g ?? b ?? "(no names)";
    }

    private static Func<Record, ModuleContext, Task> RegisterValidate<T>(Action<T, ModuleContext>? rules) where T : Record, IRegisterEntry =>
        async (rec, ctx) =>
        {
            var x = (T)rec;
            rules?.Invoke(x, ctx);
            await RegisterNumbers.CheckUniqueAsync(ctx, x);
        };

    private static Func<Record, ModuleContext, Task> RegisterBeforeSave<T>(Func<T, DateOnly?> sacramentDate, Action<T>? setTitle) where T : Record, IRegisterEntry =>
        async (rec, ctx) =>
        {
            var x = (T)rec;
            setTitle?.Invoke(x);
            if (ctx.IsNew && string.IsNullOrWhiteSpace(x.RegistrationNo) && sacramentDate(x) is { } d)
                x.RegistrationNo = await RegisterNumbers.NextAsync<T>(ctx.Db, d.Year);
        };
}

/// <summary>
/// Registration numbers stay free text (spec §5). Convention "&lt;seq&gt;/&lt;yyyy&gt;" with the sequence restarting each year;
/// "Copy" marks a copy of an entry kept elsewhere and may repeat.
/// </summary>
public static partial class RegisterNumbers
{
    [GeneratedRegex(@"^\s*(\d+)\s*/\s*(\d{4})\s*$")]
    private static partial Regex SeqYearRx();

    public static bool IsCopy(string? no) => string.Equals(no?.Trim(), "Copy", StringComparison.OrdinalIgnoreCase);

    /// <summary>Parses "12/2026" → (12, 2026).</summary>
    public static (int Seq, int Year)? Parse(string? no)
    {
        var m = no is null ? null : SeqYearRx().Match(no);
        return m is { Success: true } && int.TryParse(m.Groups[1].Value, out var s) && int.TryParse(m.Groups[2].Value, out var y) ? (s, y) : null;
    }

    /// <summary>Next number for the register and year: highest sequence already used for that year + 1, as "seq/yyyy".</summary>
    public static async Task<string> NextAsync<T>(ParishDbContext db, int year) where T : Record, IRegisterEntry
    {
        var p = Expression.Parameter(typeof(T), "x");
        var prop = Expression.Property(p, nameof(IRegisterEntry.RegistrationNo));
        var like = typeof(DbFunctionsExtensions).GetMethod(nameof(DbFunctionsExtensions.Like), [typeof(DbFunctions), typeof(string), typeof(string)])!;
        var test = Expression.Call(like, Expression.Constant(EF.Functions), Expression.Coalesce(prop, Expression.Constant("")),
            Expression.Constant($"%/%{year.ToString(CultureInfo.InvariantCulture)}%"));
        var numbers = await db.Set<T>().AsNoTracking()
            .Where(Expression.Lambda<Func<T, bool>>(test, p))
            .Select(Expression.Lambda<Func<T, string?>>(prop, p))
            .ToListAsync();
        var max = numbers.Select(Parse).Where(n => n?.Year == year).Select(n => n!.Value.Seq).DefaultIfEmpty(0).Max();
        return $"{max + 1}/{year}";
    }

    /// <summary>On create (or when the number is changed) the number must not already be used in the same register.</summary>
    public static async Task CheckUniqueAsync<T>(ModuleContext ctx, T x) where T : Record, IRegisterEntry
    {
        var no = x.RegistrationNo?.Trim();
        if (string.IsNullOrEmpty(no) || IsCopy(no)) return;
        if (!ctx.IsNew)
        {
            var entry = ctx.Db.Entry(x);
            if (entry.State != EntityState.Detached &&
                string.Equals((entry.Property(nameof(IRegisterEntry.RegistrationNo)).OriginalValue as string)?.Trim(), no, StringComparison.Ordinal))
                return; // unchanged: imported duplicates stay editable
        }
        x.RegistrationNo = no;
        var p = Expression.Parameter(typeof(T), "x");
        var test = Expression.AndAlso(
            Expression.Equal(Expression.Property(p, nameof(IRegisterEntry.RegistrationNo)), Expression.Constant(no, typeof(string))),
            Expression.NotEqual(Expression.Property(p, nameof(Record.Id)), Expression.Constant(x.Id)));
        if (await ctx.Db.Set<T>().AsNoTracking().AnyAsync(Expression.Lambda<Func<T, bool>>(test, p)))
            ctx.Error("registrationNo", $"Registration No. {no} is already used in this register.");
    }
}

using System.Globalization;
using System.Linq.Expressions;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;
using static Cdms.Api.Modules.FieldType;

namespace Cdms.Api.Modules;

// Sacrament registers (docs/legacy/02-registers-certificates.md §2, rules from §5; developer note: docs/build/registers.md).
// Legacy had no required fields and no side effects: register saves never change parishioners or families.
public static partial class Catalog
{
    static partial void AddRegistersExtra(ModuleRegistry r)
    {
        // Menu order as the legacy Registers page (the Christian Initiation register was removed on 24 Dec 2026): Baptism, Holy Communion, Confirmation,
        // Betrothal, Marriage, Death, Family Tomb, Transfer.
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

    private const string RegNoHelp = "The number in the register book (e.g. 8/2026), if known.";

    private static FieldDef[] RegisterBlock(string label = "Registration No.") =>
    [
        new("registrationNo", label) { List = true, Search = true, Section = "Register", Help = RegNoHelp, MaxLength = 50 },
        // Book No. and Page No. were removed from all registers (24 Dec 2026); the columns and their values stay in the database.
    ];

    /// <summary>
    /// Fields removed from a register (23–24 Dec 2026): not shown anywhere — not on New or Edit, the record page, the list
    /// or its filters, nor printed on a certificate. Their stored values are kept, and saving an entry keeps them (e.g. the
    /// member / family links filled in when an entry is started from a member's page).
    /// </summary>
    private static FieldDef[] HideOnNew(FieldDef[] fields, params string[] keys) =>
        fields.Select(f => keys.Contains(f.Key) ? f with { Hidden = true, List = false } : f).ToArray();

    private static FieldDef PersonLink() =>
        new("parishionerId", "Member", Reference) { Ref = "parishioners", Help = "Link to the person in the parish directory, if they are a member." };

    private static FieldDef FamilyLink(bool list = false) =>
        new("familyId", "Family", Reference) { Ref = "families", Filter = true, List = list };

    /// <summary>Groom / bride block of the two-party registers (keys "groom…" / "bride…").</summary>
    private static IEnumerable<FieldDef> PartyBlock(string side, string heading, bool betrothal)
    {
        var p = side.ToLowerInvariant();
        var who = side == "Groom" ? "Groom" : "Bride";
        yield return new($"{p}ParishionerId", $"{who} (member)", Reference) { Ref = "parishioners", Section = heading, Help = "Link to the parish directory, if a member." };
        yield return new($"{p}FamilyId", $"{who}'s family", Reference) { Ref = "families", Help = "The family before the marriage." };
        yield return new($"{p}HouseName", $"{who} house name") { Search = true };
        yield return new($"{p}BaptismName", $"{who} baptism name") { Search = true };
        yield return new($"{p}CivilName", $"{who} civil name") { Search = true };
        if (betrothal) yield return new($"{p}Gender", $"{who} gender", Sex);
        yield return new($"{p}FatherName", $"{who} name of father");
        yield return new($"{p}MotherName", $"{who} name of mother");
        yield return new($"{p}Parish", $"{who} parish") { Search = true };
        yield return new($"{p}Diocese", $"{who} diocese");
        yield return new($"{p}DateOfBirth", $"{who} date of birth", Date) { NotFuture = true };
        yield return new($"{p}DateOfBaptism", $"{who} date of baptism", Date) { NotFuture = true };
        yield return new($"{p}DateOfConfirmation", $"{who} confirmation date", Date) { NotFuture = true };
        yield return new($"{p}DateOfCommunion", $"{who} date of holy communion", Date) { NotFuture = true };
        if (betrothal) yield return new($"{p}PlaceOfBaptism", $"{who} place of baptism");
    }

    // ------------------------------------------------------------------ registers

    private static void AddBaptisms(ModuleRegistry r) => r.Add<BaptismRecord>(new ModuleDef
    {
        Key = "baptisms", Title = "Baptism Register", Singular = "Baptism record", Menu = "Registers", AllowDelete = true, Order = 120, Icon = "water",
        TitleField = "baptismName", SubtitleField = "houseName", DefaultSort = "dateOfBaptism",
        // Not on the new-baptism form (23–24 Dec 2026): the member link ("Reg id" in the old system),
        // from other parish, vicar. (Parish is back since 29 Dec 2026, filled in from Parish settings.) They stay on Edit; the member link is still filled in when the entry is added from a member.
        Fields = HideOnNew(
        [
            .. RegisterBlock(),
            PersonLink(), FamilyLink(),
            new("houseName", "House name") { List = true, Search = true, Section = "Child" },
            new("baptismName", "Baptism name") { Required = true, List = true, Search = true },
            new("petName", "Civil name") { List = true, Search = true, Help = "Civil (official) name." },
            new("gender", "Gender", Sex) { List = true, Filter = true },
            // the same order as the baptism certificate prints them
            new("fatherName", "Name of father") { Search = true },
            new("motherName", "Name of mother") { Search = true },
            new("parish", "Parish"),
            new("diocese", "Diocese"),
            new("dateOfBirth", "Date of birth", Date) { NotFuture = true, Section = "Baptism" },
            new("placeOfBirth", "Place of birth"),
            new("dateOfBaptism", "Date of baptism", Date) { NotFuture = true, List = true, Filter = true },
            new("baptisedAt", "Place of baptism"),
            new("dateOfConfirmation", "Confirmation date", Date),
            new("godfather", "Godfather (parish, house name, name)") { Search = true },
            new("godmother", "Godmother (parish, house name, name)") { Search = true },
            new("baptisedBy", "Baptised by"),
            new("vicar", "Vicar"),
            new("fromOtherParish", "From other parish"),
            new("dateOfHolyCommunion", "Holy communion date", Date) { Hidden = true, List = false },   // not on the forms (Jan 2027); stored values kept
            new("remarks", "Remarks", LongText) { Wide = true, Help = "Marginal notes (e.g. marriage) are kept here." },
        ], "parishionerId", "fromOtherParish", "vicar"),
        Validate = RegisterValidate<BaptismRecord>((x, ctx) =>
            NotBefore(ctx, "dateOfBaptism", x.DateOfBaptism, x.DateOfBirth, "Date of baptism", "the date of birth")),
        BeforeSave = RegisterBeforeSave<BaptismRecord>(x => x.DateOfBaptism, null),
    });

    private static void AddCommunions(ModuleRegistry r) => r.Add<HolyCommunionRecord>(new ModuleDef
    {
        Key = "communions", Title = "Holy Communion Register", Singular = "Holy Communion record", Menu = "Registers", AllowDelete = true, Order = 140, Icon = "communion",
        TitleField = "title", SubtitleField = "houseName", DefaultSort = "dateOfCommunion",
        // Not on the new Holy Communion form (24 Dec 2026): the member link ("reg id" / parishioner), family,
        // vicar, celebrant. They stay on Edit; an entry added from a member is still linked to the member and family.
        // (The old register's "surname" held the civil name; it was merged into Civil name on import.)
        Fields = HideOnNew(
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
            // the certificate's order (Jan 2027): parish and diocese after the parents; date of confirmation added
            new("parish", "Parish"),
            new("diocese", "Diocese"),
            new("dateOfBirth", "Date of birth", Date) { NotFuture = true },
            new("dateOfBaptism", "Date of baptism", Date) { NotFuture = true },
            new("dateOfConfirmation", "Date of confirmation", Date) { NotFuture = true },
            new("dateOfCommunion", "Date of holy communion", Date) { NotFuture = true, List = true, Filter = true, Section = "Holy Communion" },
            new("placeOfCommunion", "Place of holy communion"),
            new("minister", "Minister"),
            // not printed on the certificate (Jan 2027): off the forms; stored values kept
            new("celebrant", "Celebrant") { Hidden = true, List = false },
            new("vicar", "Vicar") { Hidden = true, List = false },
            new("remarks", "Remarks", LongText) { Wide = true },
        ], "parishionerId", "vicar", "celebrant"),
        Validate = RegisterValidate<HolyCommunionRecord>((x, ctx) =>
        {
            RequireName(ctx, x.BaptismName, x.CivilName, "civilName");
            NotBefore(ctx, "dateOfCommunion", x.DateOfCommunion, x.DateOfBaptism, "Date of holy communion", "the date of baptism");
        }),
        BeforeSave = RegisterBeforeSave<HolyCommunionRecord>(x => x.DateOfCommunion, x => x.Title = PersonTitle(x.CivilName, x.BaptismName)),
    });

    private static void AddConfirmations(ModuleRegistry r) => r.Add<ConfirmationRecord>(new ModuleDef
    {
        Key = "confirmations", Title = "Confirmation Register", Singular = "Confirmation record", Menu = "Registers", AllowDelete = true, Order = 130, Icon = "confirmation",
        TitleField = "title", SubtitleField = "houseName", DefaultSort = "dateOfConfirmation",
        // Not on the new Confirmation form (24 Dec 2026): the godparent, the member link ("reg id"), family, vicar, from other
        // parish. They stay on Edit; an entry added from a member is still linked to the member and family.
        Fields = HideOnNew(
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
            // the certificate's order (Jan 2027): parish and diocese back after the parents; place of birth and of baptism added
            new("parish", "Parish"),
            new("diocese", "Diocese"),
            new("dateOfBirth", "Date of birth", Date) { NotFuture = true },
            new("placeOfBirth", "Place of birth"),
            new("dateOfBaptism", "Date of baptism", Date) { NotFuture = true },
            new("placeOfBaptism", "Place of baptism"),
            new("dateOfConfirmation", "Date of confirmation", Date) { NotFuture = true, List = true, Filter = true, Section = "Confirmation" },
            new("placeOfConfirmation", "Place of confirmation"),
            // one "Godfather / Godmother" line, as in the old register and certificate (31 Dec 2026); the separate godfather and
            // godmother used for a few days are kept in the database (copied into it) but not shown
            new("godparent", "Godfather / Godmother") { Search = true },
            new("godfather", "Godfather (parish, house name, name)") { Hidden = true, List = false },
            new("godmother", "Godmother (parish, house name, name)") { Hidden = true, List = false },
            new("minister", "Minister"),
            // not printed on the certificate (Jan 2027): off the forms; stored values kept
            new("vicar", "Vicar") { Hidden = true, List = false },
            new("fromOtherParish", "From other parish") { Hidden = true, List = false },
            new("remarks", "Remarks", LongText) { Wide = true },
        ], "parishionerId", "vicar", "fromOtherParish"),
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
        Key = "betrothals", Title = "Betrothal Register", Singular = "Betrothal record", Menu = "Registers", AllowDelete = true, Order = 150, Icon = "rings",
        Description = "Betrothals, including one-sided NOC (Form A) entries where only one party is filled in.",
        TitleField = "title", DefaultSort = "dateOfBetrothal",
        // Dates are real dates (24 Dec 2026): each party's confirmation date, the three banns Sundays and the proposed marriage
        // date; old free-text entries were carried over (LegacyDates). Not on the new form: the groom's and bride's member
        // links ("male / female reg id"), vicar, remarks — they stay on Edit.
        Fields = HideOnNew(
        [
            .. RegisterBlock(),
            new("title", "Couple") { ReadOnly = true, Help = "Groom & bride, filled in on save." },
            .. PartyBlock("Groom", "Bridegroom", betrothal: true),
            .. PartyBlock("Bride", "Bride", betrothal: true),
            new("dateOfBetrothal", "Date of betrothal", Date) { List = true, Filter = true, Section = "Betrothal", Help = "For a Form A NOC entry: the proposed date." },
            new("placeOfBetrothal", "Place of betrothal") { Help = "For a Form A NOC entry: the proposed place." },
            new("minister", "Minister"),
            new("witness1", "Witness 1", LongText) { Help = "Diocese, parish, house name, name of father, name." },
            new("witness2", "Witness 2", LongText) { Help = "Diocese, parish, house name, name of father, name." },
            new("bannsDate1", "First Sunday", Date) { Section = "Date of banns" },
            new("bannsDate2", "Second Sunday", Date),
            new("bannsDate3", "Third Sunday", Date),
            new("proposedMarriagePlace", "Proposed marriage place") { Section = "Proposed marriage" },
            new("dateOfProposedMarriage", "Proposed marriage date", Date),
            new("permissionDetails", "Details of permission / dispensation", LongText) { Wide = true, Hidden = true, List = false },   // printed on no form (Jan 2027); stored values kept
            new("vicar", "Vicar"),
            new("remarks", "Remarks", LongText) { Wide = true },
        ], "groomParishionerId", "brideParishionerId", "vicar"),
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
        Key = "marriages", Title = "Marriage Register", Singular = "Marriage record", Menu = "Registers", AllowDelete = true, Order = 160, Icon = "marriage",
        // sent with the list rows for the printed list (jubilees)
        ListData = ["groomCivilName", "groomBaptismName", "groomHouseName", "brideCivilName", "brideBaptismName", "brideHouseName", "placeOfMarriage", "blessedBy", "witness1", "witness2"],
        TitleField = "title", SubtitleField = "placeOfMarriage", DefaultSort = "dateOfMarriage",
        // Not on the new Marriage form (24 Dec 2026): celebrants, vicar, date of betrothal, from other parish, conversion — they stay
        // on Edit, and no marriage certificate prints them. (Book/page No. were removed from all registers; this form never had
        // confirmation dates: Forms D/E read them from the groom's and bride's member records.)
        Fields = HideOnNew(
        [
            .. RegisterBlock(),
            new("familySlNo", "Family Sl. No.", Integer),   // hidden (Jan 2027): the family comes from the member; stored values kept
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
        ], "celebrants", "vicar", "dateOfBetrothal", "fromOtherParish", "conversion", "familySlNo"),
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
        Key = "deaths", Title = "Death Register", Singular = "Death record", Menu = "Registers", AllowDelete = true, Order = 170, Icon = "cross",
        TitleField = "title", SubtitleField = "houseName", DefaultSort = "dateOfDeath",
        // Date of baptism added (24 Dec 2026). Not on the new Death form: from other parish, vicar, the member link ("reg id"),
        // family — they stay on Edit; an entry added from a member is still linked to the member and family.
        Fields = HideOnNew(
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
            // the certificate's order (Jan 2027): parish and diocese after the spouse; confirmation and communion dates added
            new("parish", "Parish"),
            new("diocese", "Diocese"),
            new("dateOfBirth", "Date of birth", Date) { NotFuture = true },
            new("dateOfBaptism", "Date of baptism", Date) { NotFuture = true },
            new("dateOfConfirmation", "Date of confirmation", Date) { NotFuture = true },
            new("dateOfCommunion", "Date of holy communion", Date) { NotFuture = true },
            new("dateOfDeath", "Date of death", Date) { NotFuture = true, List = true, Filter = true, Section = "Death & funeral" },
            new("dateOfFuneral", "Date of funeral", Date) { NotFuture = true, List = true },
            new("funeralPlace", "Place of funeral"),
            new("minister", "Minister"),
            // not printed on the certificate (Jan 2027): off the forms; stored values kept
            new("causeOfDeath", "Cause of death") { Hidden = true, List = false },
            new("fromOtherParish", "From other parish", Bool) { Hidden = true, List = false },
            new("vicar", "Vicar") { Hidden = true, List = false },
            new("remarks", "Remarks", LongText) { Wide = true },
        ], "fromOtherParish", "vicar", "parishionerId"),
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
        Key = "tombs", Title = "Family Tomb Register", Singular = "Family tomb", Menu = "Registers", AllowDelete = true, Order = 180, Icon = "tomb",
        ListData = ["membersToBeBuried", "remarks"],   // sent with the list rows for the printed list
        TitleField = "familyName", SubtitleField = "tombNo", DefaultSort = "registrationDate",
        // Not on the new Family tomb form (24 Dec 2026): fee paid by, ownership fee paid, paid on, burial details (they stay on Edit).
        Fields = HideOnNew(
        [
            new("registrationDate", "Registration date", Date) { NotFuture = true, List = true, Filter = true, Section = "Tomb" },
            new("orderNo", "Order No.") { List = true, Search = true, Help = "Number of the order (Orders register) for this tomb." },
            new("tombNo", "Tomb No.") { List = true, Search = true },
            // The family is chosen from the list (required); its name is copied into "familyName" on save, which the list,
            // the search and the title use (and which older entries without a linked family still have). 24 Dec 2026.
            new("familyId", "Family name", Reference) { Ref = "families", Filter = true, Required = true },
            new("familyName", "Family name") { List = true, Search = true, Hidden = true },
            new("feePaidBy", "Fee paid by") { Section = "Fee" },
            new("ownershipFee", "Ownership fee paid", FieldType.Decimal),
            new("paidOn", "Paid on", Date) { NotFuture = true },
            new("burialDetails", "Burial details", LongText) { Wide = true, Section = "Burials" },
            new("membersToBeBuried", "Members to be buried", LongText) { Wide = true, Input = "familyMembers",
                Help = "Pick members of the family (several can be added); a name can also be typed." },
            new("remarks", "Remarks", LongText) { Wide = true },
        ], "feePaidBy", "ownershipFee", "paidOn", "burialDetails"),
        Validate = (rec, ctx) =>
        {
            var x = (FamilyTombRecord)rec;
            if (x.OwnershipFee < 0) ctx.Error("ownershipFee", "The fee cannot be negative.");
            if (x.FamilyId is null) ctx.Error("familyId", "Choose the family.");
            return Task.CompletedTask;
        },
        BeforeSave = (rec, ctx) =>
        {
            var x = (FamilyTombRecord)rec;
            var name = x.FamilyId is Guid id ? ctx.Db.Families.Where(f => f.Id == id).Select(f => f.Name).FirstOrDefault() : null;
            if (!string.IsNullOrWhiteSpace(name)) x.FamilyName = name;
            return Task.CompletedTask;
        },
    });

    private static void AddTransfers(ModuleRegistry r) => r.Add<TransferRecord>(new ModuleDef
    {
        Key = "transfers", Title = "Transfer Register", Singular = "Transfer record", Menu = "Registers", AllowDelete = true, Order = 190, Icon = "transfer",
        // Not on the Registers page (24 Dec 2026): a transfer is made from the family's page (Transfer family). Entries,
        // the transfer certificate and the register list (/m/transfers) still work.
        HiddenInMenu = true,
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
            // set by the family page's Transfer family (Jan 2027); not on the forms
            new("memberIds", "Members transferred (ids)") { Hidden = true, List = false },
            new("kind", "Kind of transfer") { Hidden = true, List = false },
            new("newFamilyId", "New family", Reference) { Ref = "families", Hidden = true, List = false },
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
            // The registration number is never made up: it is typed from the register book (or kept from the old data).
            await Task.CompletedTask;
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

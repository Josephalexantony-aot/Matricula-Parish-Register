using System.Globalization;
using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;
using ParishNext.Api.Data;
using ParishNext.Api.Modules;

namespace ParishNext.Api.Import;

// Sacrament registers other than baptism (docs/legacy/02-registers-certificates.md §2).
// Legacy reg_id / male_reg_id / female_reg_id → parishioner, family_id → family; LegacyId = legacy id.
public partial class LegacyImporter
{
    // Legacy id → new record; used later by the certificate importer.
    private readonly Dictionary<long, HolyCommunionRecord> _communions = [];
    private readonly Dictionary<long, ConfirmationRecord> _confirmations = [];
    private readonly Dictionary<long, InitiationRecord> _initiations = [];
    private readonly Dictionary<long, BetrothalRecord> _betrothals = [];
    private readonly Dictionary<long, MarriageRecord> _marriages = [];
    private readonly Dictionary<long, DeathRecord> _deaths = [];
    private readonly Dictionary<long, FamilyTombRecord> _tombs = [];
    private readonly Dictionary<long, TransferRecord> _transfers = [];

    partial void ImportRegisters(SqliteConnection src)
    {
        LinkBaptismFamilies(src);
        ImportCommunions(src);
        ImportConfirmations(src);
        ImportInitiations(src);
        ImportBetrothals(src);
        ImportMarriages(src);
        ImportDeaths(src);
        ImportTombs(src);
        ImportTransfers(src);
    }

    // ---------------------------------------------------------------- baptism → family

    private void LinkBaptismFamilies(SqliteConnection src)
    {
        const string t = "baptism_register";
        foreach (var r in Read(src, t))
        {
            var id = Long(r, "id") ?? 0;
            if (!_baptisms.TryGetValue(id, out var b) || b.LegacyId != id) continue;
            b.FamilyId = FamilyOf(t, id, Long(r, "family_id"), b.Parishioner)?.Id;
        }
    }

    // ---------------------------------------------------------------- single-person registers

    private void ImportCommunions(SqliteConnection src)
    {
        const string t = "holy_communion_register";
        var rows = Read(src, t);
        var dups = new RegNoTracker(this, t);
        foreach (var r in rows)
        {
            var id = Long(r, "id") ?? 0;
            var person = PersonOf(t, id, Long(r, "reg_id"), "reg_id");
            var surname = Str(r, "surname");
            var pet = Str(r, "pet_name");
            var remarks = Str(r, "remarks");
            if (surname is not null && pet is not null && !string.Equals(surname, pet, StringComparison.OrdinalIgnoreCase))
            {
                remarks = string.IsNullOrEmpty(remarks) ? $"Surname (old register): {surname}" : $"{remarks}\nSurname (old register): {surname}";
                _r.Note("Holy communion: 'surname' differed from 'pet name' (civil name) → kept in remarks");
            }
            var x = new HolyCommunionRecord
            {
                LegacyId = id,
                RegistrationNo = Str(r, "registration_no"),
                BookNo = BookNo(r),
                PageNo = PageNo(r),
                ParishionerId = person?.Id,
                FamilyId = FamilyOf(t, id, Long(r, "family_id"), person)?.Id,
                HouseName = Str(r, "house_name"),
                BaptismName = Str(r, "baptism_name"),
                CivilName = pet ?? surname,
                Gender = GenderOf(r),
                FatherName = Str(r, "name_of_father"),
                MotherName = Str(r, "name_of_mother"),
                Parish = Str(r, "parish"),
                Diocese = Str(r, "diocese"),
                DateOfBaptism = Date(r, "date_of_baptism", t, id),
                DateOfCommunion = Date(r, "date_of_holy_communion", t, id),
                PlaceOfCommunion = Str(r, "from_other_parish"),
                Minister = Str(r, "communion_given_by"),
                Celebrant = Str(r, "celebrant"),
                Vicar = Str(r, "vicar"),
                Remarks = remarks,
            };
            x.Title = Catalog.PersonTitle(x.CivilName, x.BaptismName);
            if (!_communions.TryAdd(id, x)) { DuplicateId(t, id); continue; }
            dups.Check(id, x.RegistrationNo, x.DateOfCommunion);
            db.Add(x);
        }
        _r.Counts[t] = [rows.Count, _communions.Count];
    }

    private void ImportConfirmations(SqliteConnection src)
    {
        const string t = "confirmation_register";
        var rows = Read(src, t);
        var dups = new RegNoTracker(this, t);
        foreach (var r in rows)
        {
            var id = Long(r, "id") ?? 0;
            var person = PersonOf(t, id, Long(r, "reg_id"), "reg_id");
            var x = new ConfirmationRecord
            {
                LegacyId = id,
                RegistrationNo = Str(r, "registration_no"),
                BookNo = BookNo(r),
                PageNo = PageNo(r),
                ParishionerId = person?.Id,
                FamilyId = FamilyOf(t, id, Long(r, "family_id"), person)?.Id,
                HouseName = Str(r, "house_name"),
                BaptismName = Str(r, "baptism_name"),
                CivilName = Str(r, "civil_name"),
                Gender = GenderOf(r),
                FatherName = Str(r, "name_of_father"),
                MotherName = Str(r, "name_of_mother"),
                DateOfBirth = Date(r, "date_of_birth", t, id),
                DateOfBaptism = Date(r, "date_of_baptism", t, id),
                Parish = Str(r, "parish"),
                Diocese = Str(r, "celebrant"),
                DateOfConfirmation = Date(r, "date_of_confirmation", t, id),
                PlaceOfConfirmation = Str(r, "place_of_confirmation"),
                Minister = Str(r, "minister"),
                Godparent = Str(r, "name_of_godfather_mother"),
                Vicar = Str(r, "vicar"),
                FromOtherParish = Str(r, "from_other_parish"),
                Remarks = Str(r, "remarks"),
            };
            x.Title = Catalog.PersonTitle(x.CivilName, x.BaptismName);
            if (!_confirmations.TryAdd(id, x)) { DuplicateId(t, id); continue; }
            dups.Check(id, x.RegistrationNo, x.DateOfConfirmation);
            db.Add(x);
        }
        _r.Counts[t] = [rows.Count, _confirmations.Count];
    }

    private void ImportInitiations(SqliteConnection src)
    {
        const string t = "initiation_register";
        var rows = Read(src, t);
        var dups = new RegNoTracker(this, t);
        foreach (var r in rows)
        {
            var id = Long(r, "id") ?? 0;
            var person = PersonOf(t, id, Long(r, "reg_id"), "reg_id");
            var x = new InitiationRecord
            {
                LegacyId = id,
                RegistrationNo = Str(r, "register_no"),
                BookNo = BookNo(r),
                PageNo = PageNo(r),
                ParishionerId = person?.Id,
                FamilyId = FamilyOf(t, id, Long(r, "family_id"), person)?.Id,
                HouseName = Str(r, "family_name"),
                BaptismName = Str(r, "baptismal_name"),
                CivilName = Str(r, "pet_name"),
                Gender = GenderOf(r),
                DateOfBirth = Date(r, "date_of_birth", t, id),
                PlaceOfBirth = Str(r, "place_of_birth"),
                DateOfBaptism = Date(r, "date_of_baptism", t, id),
                Panchayat = Str(r, "panchayat"),
                PanchayatRegNo = Str(r, "panchayat_reg_no"),
                AddressHouseName = Str(r, "address_house_name"),
                AddressPlace = Str(r, "address_place"),
                PinCode = Str(r, "pin_code"),
                District = Str(r, "district"),
                State = Str(r, "state"),
                Country = Str(r, "country"),
                FatherName = Str(r, "name_of_father"),
                FatherBaptismalName = Str(r, "baptismal_name_of_father"),
                FatherFamilyName = Str(r, "family_name_of_father"),
                FatherTitle = Str(r, "title_of_father"),
                FatherProfession = Str(r, "profession_of_father"),
                FatherReligion = Str(r, "religion_of_father"),
                FatherBornOn = Date(r, "father_born_on", t, id),
                FatherBornAt = Str(r, "father_born_at"),
                FatherBaptisedAt = Str(r, "father_baptised_at"),
                MotherName = Str(r, "name_of_mother"),
                MotherBaptismalName = Str(r, "baptismal_name_of_mother"),
                MotherFamilyName = Str(r, "family_name_of_mother"),
                MotherTitle = Str(r, "title_of_mother"),
                MotherProfession = Str(r, "professon_of_mother"),
                MotherReligion = Str(r, "religion_of_mother"),
                MotherBornOn = Date(r, "mother_born_on", t, id),
                MotherBornAt = Str(r, "mother_born_at"),
                MotherBaptisedAt = Str(r, "mother_baptised_at"),
                Parish = Str(r, "parish"),
                Diocese = Str(r, "diocese"),
                GodfatherName = Str(r, "name_of_godfather"),
                GodfatherFamilyName = Str(r, "family_name_of_godfather"),
                GodfatherParish = Str(r, "parish_of_godfather"),
                GodmotherName = Str(r, "name_of_godmother"),
                GodmotherFamilyName = Str(r, "family_name_of_godmother"),
                GodmotherParish = Str(r, "parish_of_godmother"),
                Minister = Str(r, "minister"),
                DesignationPlace = Str(r, "designation_place"),
                BaptisedAt = Str(r, "baptised_at"),
                FromOtherParish = Str(r, "from_other_parish"),
                Vicar = Str(r, "vicar"),
                ConfirmationInfo = TextDate(r, "confirmation_date", t),
                HolyCommunionInfo = TextDate(r, "holy_communion_date", t),
                Remarks = Str(r, "remarks"),
            };
            x.Title = Catalog.PersonTitle(x.CivilName, x.BaptismName);
            if (!_initiations.TryAdd(id, x)) { DuplicateId(t, id); continue; }
            dups.Check(id, x.RegistrationNo, x.DateOfBaptism);
            db.Add(x);
        }
        _r.Counts[t] = [rows.Count, _initiations.Count];
    }

    private void ImportDeaths(SqliteConnection src)
    {
        const string t = "death_register";
        var rows = Read(src, t);
        var dups = new RegNoTracker(this, t);
        foreach (var r in rows)
        {
            var id = Long(r, "id") ?? 0;
            var person = PersonOf(t, id, Long(r, "reg_id"), "reg_id");
            var x = new DeathRecord
            {
                LegacyId = id,
                RegistrationNo = Str(r, "registration_no"),
                BookNo = BookNo(r),
                PageNo = PageNo(r),
                ParishionerId = person?.Id,
                FamilyId = FamilyOf(t, id, Long(r, "family_id"), person)?.Id,
                HouseName = Str(r, "house_name"),
                BaptismName = Str(r, "baptism_name"),
                CivilName = Str(r, "civil_name"),
                Gender = GenderOf(r),
                FatherName = Str(r, "name_of_father"),
                MotherName = Str(r, "name_of_mother"),
                SpouseName = Str(r, "name_of_husband_or_wife"),
                Parish = Str(r, "parish"),
                Diocese = Str(r, "diocese"),
                DateOfBirth = Date(r, "date_of_birth", t, id),
                DateOfDeath = Date(r, "date_of_death", t, id),
                CauseOfDeath = Str(r, "death_cause"),
                DateOfFuneral = Date(r, "date_of_funeral", t, id),
                FuneralPlace = Str(r, "death_place"),
                Minister = Str(r, "minister"),
                Vicar = Str(r, "vicar"),
                FromOtherParish = Bool(r, "from_other_parish") == true,
                Remarks = Str(r, "remarks"),
            };
            x.Title = Catalog.PersonTitle(x.CivilName, x.BaptismName);
            if (!_deaths.TryAdd(id, x)) { DuplicateId(t, id); continue; }
            dups.Check(id, x.RegistrationNo, x.DateOfDeath);
            db.Add(x);
        }
        _r.Counts[t] = [rows.Count, _deaths.Count];
    }

    // ---------------------------------------------------------------- two-party registers

    private void ImportBetrothals(SqliteConnection src)
    {
        const string t = "betrothal_register";
        var rows = Read(src, t);
        var dups = new RegNoTracker(this, t);
        foreach (var r in rows)
        {
            var id = Long(r, "id") ?? 0;
            var groom = PersonOf(t, id, Long(r, "male_reg_id"), "male_reg_id");
            var bride = PersonOf(t, id, Long(r, "female_reg_id"), "female_reg_id");
            var (groomConf, groomPlace) = SplitConfirmationOrPlace(TextDate(r, "male_place_of_baptism", t));
            var (brideConf, bridePlace) = SplitConfirmationOrPlace(TextDate(r, "female_place_of_baptism", t));
            var x = new BetrothalRecord
            {
                LegacyId = id,
                RegistrationNo = Str(r, "registration_no"),
                BookNo = BookNo(r),
                PageNo = PageNo(r),
                GroomParishionerId = groom?.Id,
                GroomFamilyId = groom?.Family?.Id, // legacy kept no family ids for betrothals
                GroomBaptismName = Str(r, "male_baptism_name"),
                GroomCivilName = Str(r, "male_civil_name"),
                GroomHouseName = Str(r, "male_house_name"),
                GroomFatherName = Str(r, "male_name_of_father"),
                GroomMotherName = Str(r, "male_name_of_mother"),
                GroomParish = Str(r, "male_parish"),
                GroomDiocese = Str(r, "male_diocese"),
                GroomDateOfBirth = Date(r, "male_date_of_birth", t, id),
                GroomDateOfBaptism = Date(r, "male_date_of_baptism", t, id),
                GroomConfirmationDate = groomConf,
                GroomPlaceOfBaptism = groomPlace,
                BrideParishionerId = bride?.Id,
                BrideFamilyId = bride?.Family?.Id,
                BrideBaptismName = Str(r, "female_baptism_name"),
                BrideCivilName = Str(r, "female_civil_name"),
                BrideHouseName = Str(r, "female_house_name"),
                BrideFatherName = Str(r, "female_name_of_father"),
                BrideMotherName = Str(r, "female_name_of_mother"),
                BrideParish = Str(r, "female_parish"),
                BrideDiocese = Str(r, "female_diocese"),
                BrideDateOfBirth = Date(r, "female_date_of_birth", t, id),
                BrideDateOfBaptism = Date(r, "female_date_of_baptism", t, id),
                BrideConfirmationDate = brideConf,
                BridePlaceOfBaptism = bridePlace,
                DateOfBetrothal = Date(r, "date_of_betrothal", t, id),
                PlaceOfBetrothal = Str(r, "from_other_parish"),
                Minister = Str(r, "minister"),
                Witness1 = Str(r, "witness_1"),
                Witness2 = Str(r, "witness_2"),
                DateOfBanns = TextDate(r, "banns_1", t),
                ProposedMarriagePlace = Str(r, "banns_2"),
                ProposedMarriageDate = TextDate(r, "banns_3", t),
                PermissionDetails = Str(r, "details_of_permission"),
                Vicar = Str(r, "vicar"),
                Remarks = Str(r, "remarks"),
            };
            x.Title = Catalog.CoupleTitle(x.GroomCivilName, x.GroomBaptismName, x.BrideCivilName, x.BrideBaptismName);
            if (!_betrothals.TryAdd(id, x)) { DuplicateId(t, id); continue; }
            dups.Check(id, x.RegistrationNo, x.DateOfBetrothal);
            db.Add(x);
        }
        _r.Counts[t] = [rows.Count, _betrothals.Count];
    }

    private void ImportMarriages(SqliteConnection src)
    {
        const string t = "marriage_register";
        var rows = Read(src, t);
        var dups = new RegNoTracker(this, t);
        foreach (var r in rows)
        {
            var id = Long(r, "id") ?? 0;
            var groom = PersonOf(t, id, Long(r, "male_reg_id"), "male_reg_id");
            var bride = PersonOf(t, id, Long(r, "female_reg_id"), "female_reg_id");
            var x = new MarriageRecord
            {
                LegacyId = id,
                RegistrationNo = Str(r, "registration_no"),
                BookNo = BookNo(r),
                PageNo = PageNo(r),
                FamilySlNo = (int?)Long(r, "family_sl_no") is > 0 and var sl ? sl : null,
                GroomParishionerId = groom?.Id,
                GroomFamilyId = FamilyOf(t, id, Long(r, "male_family_id"), groom, "male_family_id")?.Id,
                GroomHouseName = Str(r, "bridegroom_house_name"),
                GroomBaptismName = Str(r, "bridegroom_baptism_name"),
                GroomCivilName = Str(r, "bridegroom_civil_name"),
                GroomFatherName = Str(r, "bridegroom_name_of_father"),
                GroomMotherName = Str(r, "bridegroom_name_of_mother"),
                GroomParish = Str(r, "bridegroom_parish"),
                GroomDiocese = Str(r, "bridegroom_diocese"),
                GroomDateOfBirth = Date(r, "bridegroom_date_of_birth", t, id),
                GroomDateOfBaptism = Date(r, "bridegroom_baptism_date", t, id),
                BrideParishionerId = bride?.Id,
                BrideFamilyId = FamilyOf(t, id, Long(r, "female_family_id"), bride, "female_family_id")?.Id,
                BrideHouseName = Str(r, "bride_house_name"),
                BrideBaptismName = Str(r, "bride_baptism_name"),
                BrideCivilName = Str(r, "bride_civil_name"),
                BrideFatherName = Str(r, "bride_name_of_father"),
                BrideMotherName = Str(r, "bride_name_of_mother"),
                BrideParish = Str(r, "bride_parish"),
                BrideDiocese = Str(r, "bride_diocese"),
                BrideDateOfBirth = Date(r, "bride_date_of_birth", t, id),
                BrideDateOfBaptism = Date(r, "bride_baptism_date", t, id),
                DateOfMarriage = Date(r, "date_of_marriage", t, id),
                PlaceOfMarriage = Str(r, "place_of_marriage"),
                BlessedBy = Str(r, "blessed_by"),
                Celebrants = Str(r, "celebrants"),
                Vicar = Str(r, "vicar_name"),
                Witness1 = Str(r, "witness_1"),
                Witness2 = Str(r, "witness_2"),
                DateOfBetrothal = Date(r, "date_of_betrothal", t, id),
                FromOtherParish = Str(r, "from_other_parish"),
                Conversion = Str(r, "conversion"),
                Remarks = Str(r, "remarks"),
            };
            x.Title = Catalog.CoupleTitle(x.GroomCivilName, x.GroomBaptismName, x.BrideCivilName, x.BrideBaptismName);
            if (!_marriages.TryAdd(id, x)) { DuplicateId(t, id); continue; }
            dups.Check(id, x.RegistrationNo, x.DateOfMarriage);
            db.Add(x);
        }
        _r.Counts[t] = [rows.Count, _marriages.Count];
    }

    // ---------------------------------------------------------------- family registers

    private void ImportTombs(SqliteConnection src)
    {
        const string t = "family_tomb_register";
        var rows = Read(src, t);
        foreach (var r in rows)
        {
            var id = Long(r, "id") ?? 0;
            var fam = FamilyOf(t, id, Long(r, "family_id"), null);
            var fee = Double(r, "ownership_fee_paid");
            var x = new FamilyTombRecord
            {
                LegacyId = id,
                FamilyId = fam?.Id,
                FamilyName = Str(r, "family_name") ?? fam?.Name ?? "(no name)",
                OrderNo = Str(r, "registration_no"),
                RegistrationDate = Date(r, "registration_date", t, id),
                TombNo = Str(r, "type"),
                FeePaidBy = Str(r, "fee_paid_by"),
                OwnershipFee = fee is > 0 ? (decimal)fee.Value : null,
                PaidOn = Date(r, "paid_on", t, id),
                BurialDetails = Str(r, "burial_details"),
                MembersToBeBuried = Str(r, "members_to_be_buried"),
                Remarks = Str(r, "remarks"),
            };
            if (!_tombs.TryAdd(id, x)) { DuplicateId(t, id); continue; }
            db.Add(x);
        }
        _r.Counts[t] = [rows.Count, _tombs.Count];
    }

    private void ImportTransfers(SqliteConnection src)
    {
        const string t = "transfer_register";
        var rows = Read(src, t);
        var dups = new RegNoTracker(this, t);
        foreach (var r in rows)
        {
            var id = Long(r, "id") ?? 0;
            var fam = FamilyOf(t, id, Long(r, "family_id"), null);
            var x = new TransferRecord
            {
                LegacyId = id,
                RegistrationNo = Str(r, "registration_no"),
                BookNo = BookNo(r),
                PageNo = PageNo(r),
                FamilyId = fam?.Id,
                FamilyName = Str(r, "family_name") ?? fam?.Name ?? "(no name)",
                HeadOfFamily = Str(r, "head_of_family"),
                MembersNames = Str(r, "members_name"),
                Ward = Str(r, "ward"),
                DateOfTransfer = Date(r, "date_of_transfer", t, id),
                FromParish = Str(r, "from_parish"),
                FromDiocese = Str(r, "from_diocese"),
                ToParish = Str(r, "to_parish"),
                ToDiocese = Str(r, "to_diocese"),
                Remarks = Str(r, "remarks"),
            };
            if (!_transfers.TryAdd(id, x)) { DuplicateId(t, id); continue; }
            dups.Check(id, x.RegistrationNo, x.DateOfTransfer);
            db.Add(x);
        }
        _r.Counts[t] = [rows.Count, _transfers.Count];
    }

    // ---------------------------------------------------------------- helpers

    private Parishioner? PersonOf(string table, long id, long? legacyPersonId, string col)
    {
        if (legacyPersonId is not > 0) return null;
        if (_people.TryGetValue(legacyPersonId.Value, out var p)) return p;
        _r.Warn(table, id, "Parishioner not found", $"{col} #{legacyPersonId} is not a parishioner (deleted in the old system?). Kept without a link.");
        return null;
    }

    /// <summary>
    /// Family by legacy id. When the family no longer exists but the linked person has a family, that family is used
    /// (noted, not warned); otherwise a warning is recorded.
    /// </summary>
    private Family? FamilyOf(string table, long id, long? legacyFamilyId, Parishioner? person, string col = "family_id")
    {
        if (legacyFamilyId is > 0 && _families.TryGetValue(legacyFamilyId.Value, out var f)) return f;
        if (person?.Family is { } pf)
        {
            if (legacyFamilyId is > 0) _r.Note($"{table}.{col}: family not found → used the linked parishioner's family");
            return pf;
        }
        if (legacyFamilyId is > 0)
            _r.Warn(table, id, "Family not found", $"{col} #{legacyFamilyId} does not exist (deleted in the old system?). Kept without a family link.");
        return null;
    }

    private void DuplicateId(string table, long id) => _r.Warn(table, id, "Duplicate id", "Duplicate id; kept the first one.");

    private string? GenderOf(Dictionary<string, object?> r) =>
        Bool(r, "male") switch { true => Gender.Male, false => Gender.Female, null => null };

    private int? BookNo(Dictionary<string, object?> r) => (int?)Long(r, "book_no") is > 0 and var n ? n : null;

    private string? PageNo(Dictionary<string, object?> r) =>
        Double(r, "book_page_no") is > 0 and var p ? p.ToString("0.##", CultureInfo.InvariantCulture) : null;

    private static readonly Regex DateLike = new(@"^\s*(\d{1,2}\s*[/.\-]\s*\d{1,2}\s*[/.\-]\s*\d{2,4}|\d{4}-\d{1,2}-\d{1,2})", RegexOptions.Compiled);

    /// <summary>Betrothal *_place_of_baptism was repurposed as "Confirmation date"; older rows still hold a place.</summary>
    private (string? ConfirmationDate, string? Place) SplitConfirmationOrPlace(string? raw)
    {
        if (raw is null) return (null, null);
        if (DateLike.IsMatch(raw)) return (raw, null);
        _r.Note("Betrothal: old 'place of baptism' text (not a confirmation date) → Place of baptism");
        return (null, raw);
    }

    /// <summary>Warns about registration numbers used twice in the same register and year ("Copy" and empty are ignored).</summary>
    private sealed class RegNoTracker(LegacyImporter imp, string table)
    {
        private readonly Dictionary<(string, int?), long> _seen = [];

        public void Check(long id, string? regNo, DateOnly? date)
        {
            var no = regNo?.Trim();
            if (string.IsNullOrEmpty(no) || RegisterNumbers.IsCopy(no)) return;
            var year = RegisterNumbers.Parse(no)?.Year ?? date?.Year;
            var key = (no.ToLowerInvariant(), year);
            if (_seen.TryGetValue(key, out var first))
                imp._r.Warn(table, id, "Duplicate registration No.", $"Registration No. {no}{(year is null ? "" : $" ({year})")} is also used by entry #{first}. Both were kept.");
            else _seen[key] = id;
        }
    }
}

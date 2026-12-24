using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;
using Cdms.Api.Services;

namespace Cdms.Api.Import;

public record ImportIssue(string Severity, string Table, long? LegacyId, string Kind, string Message);

public class ImportReport
{
    public string SourcePath { get; set; } = "";
    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime FinishedAt { get; set; }
    /// <summary>table → (rows read, rows imported)</summary>
    public Dictionary<string, int[]> Counts { get; } = [];
    /// <summary>Things that were handled automatically and need no action, e.g. "unknown date (1000-01-01) → empty".</summary>
    public Dictionary<string, int> Notes { get; } = [];
    /// <summary>Records staff should review after import.</summary>
    public List<ImportIssue> Issues { get; } = [];
    public List<string> MissingTablesOrColumns { get; } = [];

    public void Note(string what) => Notes[what] = Notes.GetValueOrDefault(what) + 1;
    public void Warn(string table, long? id, string kind, string msg) => Issues.Add(new("warning", table, id, kind, msg));
}

/// <summary>
/// Reads an old PARISH INFO database (parish.sl3) and loads it into the new schema.
/// The source is never modified: it is first copied to a private snapshot and opened read-only.
/// Tolerant of version differences: missing tables/columns are reported, not fatal.
/// </summary>
public partial class LegacyImporter(ParishDbContext db)
{
    private readonly ImportReport _r = new();

    // Legacy id → new record, shared by all area importers (Import/LegacyImporter.<Area>.cs).
    private Dictionary<int, Ward> _wards = [];
    private Dictionary<long, Family> _families = [];
    private Dictionary<long, Parishioner> _people = [];
    private Dictionary<long, BaptismRecord> _baptisms = [];

    // Area hooks, run in this order after families, parishioners and baptisms; certificates are imported last.
    partial void ImportParishExtra(SqliteConnection src);
    partial void ImportRegisters(SqliteConnection src);
    partial void ImportInstitutions(SqliteConnection src);
    partial void ImportActivitiesAndInformations(SqliteConnection src);
    partial void ImportAttachments(SqliteConnection src);

    public async Task<ImportReport> RunAsync(string legacyPath, CancellationToken ct = default)
    {
        if (await db.Families.AnyAsync(ct) || await db.Parishioners.AnyAsync(ct))
            throw new InvalidOperationException("The new database already contains data. Import only runs into an empty database.");

        db.AuditEnabled = false; // one "Import" audit entry instead of thousands of "Create" entries
        _r.SourcePath = Path.GetFullPath(legacyPath);
        var snapshot = Path.Combine(Path.GetTempPath(), $"cdms-import-{Guid.NewGuid():N}.sl3");
        File.Copy(legacyPath, snapshot);
        try
        {
            await using var src = new SqliteConnection(new SqliteConnectionStringBuilder
            { DataSource = snapshot, Mode = SqliteOpenMode.ReadOnly, Pooling = false }.ToString());
            await src.OpenAsync(ct);

            await using var tx = await db.Database.BeginTransactionAsync(ct);
            ImportSettings(src);
            _wards = ImportWards(src);
            _families = ImportFamilies(src, _wards);
            _people = ImportParishioners(src, _families);
            _baptisms = ImportBaptisms(src, _people);
            ImportParishExtra(src);
            ImportRegisters(src);
            ImportInstitutions(src);
            ImportActivitiesAndInformations(src);
            ImportAttachments(src);
            ImportCertificates(src, _baptisms, _people);
            await db.SaveChangesAsync(ct);

            _r.FinishedAt = DateTime.UtcNow;
            db.ImportRuns.Add(new ImportRun { SourcePath = _r.SourcePath, ReportJson = JsonSerializer.Serialize(_r) });
            db.Log("Import", $"Imported {_r.Counts.Sum(c => c.Value[1])} records from {_r.SourcePath}; {_r.Issues.Count} to review");
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return _r;
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            File.Delete(snapshot);
        }
    }

    // ---------------------------------------------------------------- tables

    private void ImportSettings(SqliteConnection src)
    {
        var parish = Read(src, "parish").FirstOrDefault();
        var parishId = Read(src, "family").Select(r => Long(r, "parish_id")).FirstOrDefault(x => x > 0);
        var s = new ParishSettings { LegacyParishId = parishId };
        if (parish is not null)
        {
            s.ParishName = Str(parish, "name") ?? "";
            s.ChurchName = Str(parish, "church_name");
            s.Place = Str(parish, "place");
            s.Address = Str(parish, "address");
            s.Forane = Str(parish, "forane");
            s.Diocese = Str(parish, "diocese");
            s.Phone = Str(parish, "phone_no");
            s.LegacyParishId ??= Long(parish, "id");
        }
        if (string.IsNullOrWhiteSpace(s.ParishName))
            _r.Warn("parish", null, "Parish details missing", "Parish details are empty in the old system. Fill them in under Settings before printing certificates.");
        db.Settings.Add(s);
    }

    private Dictionary<int, Ward> ImportWards(SqliteConnection src)
    {
        var rows = Read(src, "parish_ward");
        var byNo = new Dictionary<int, Ward>();
        foreach (var r in rows)
        {
            var no = (int)(Long(r, "ward_no") ?? 0);
            if (byNo.ContainsKey(no)) { _r.Warn("parish_ward", Long(r, "id"), "Duplicate ward", $"Duplicate ward number {no}; kept the first one."); continue; }
            var w = new Ward
            {
                LegacyId = Long(r, "id"), WardNo = no, Name = PText(r, "ward_name") ?? $"Ward {no}",
                FeastDay = PText(r, "feast_day"), Administration = PText(r, "administration"), Notes = PText(r, "notes"),
            };
            byNo[no] = w;
            db.Wards.Add(w);
        }
        _r.Counts["wards"] = [rows.Count, byNo.Count];
        return byNo;
    }

    private Dictionary<long, Family> ImportFamilies(SqliteConnection src, Dictionary<int, Ward> wards)
    {
        var rows = Read(src, "family");
        var map = new Dictionary<long, Family>();
        foreach (var r in rows)
        {
            var id = Long(r, "id") ?? 0;
            var wardNo = (int?)Long(r, "ward_no");
            Ward? ward = null;
            if (wardNo is > 0 && !wards.TryGetValue(wardNo.Value, out ward))
                _r.Warn("family", id, "Ward not found", $"Ward number {wardNo} does not exist; family left without a ward.");
            var income = Double(r, "monthly_income");
            var f = new Family
            {
                LegacyId = id,
                FamilyNo = (int?)Long(r, "family_no") is > 0 and var n ? n : null,
                RegisterBookNo = (int?)Long(r, "athmasthithi_book") is > 0 and var bk ? bk : null,
                RegisterPageNo = (int?)Long(r, "athmasthithi_page") is > 0 and var pg ? pg : null,
                Name = PText(r, "family_name") ?? "(no name)",
                NameMalayalam = PText(r, "family_name_malayalam"),
                HeadPerson = PText(r, "head_person"),
                HeadFatherName = PText(r, "head_person_father"),
                HeadMotherName = PText(r, "head_person_mother"),
                HeadSpouseDetails = PText(r, "head_person_wife_details"),
                Ward = ward,
                WardUnit = (int?)Long(r, "ward_unit") is > 0 and var u ? u : null,
                HouseNo = PText(r, "house_no"),
                Place = PText(r, "place"),
                Address = PText(r, "address"),
                Phone = PText(r, "phone_no"),
                ResidingFrom = PText(r, "residing_from"),
                DateOfSeparation = TextDate(r, "date_of_separation", "family"),
                RegistrationYear = (int?)Long(r, "registration_year") is > 0 and var y ? y : null,
                LandInPossession = PText(r, "land_in_possession"),
                NatureOfHouse = PText(r, "nature_of_house"),
                HouseOwnership = PText(r, "house_ownership"),
                ChristianCategory = PText(r, "christian_category"),
                Cultivation = PText(r, "cultivation"),
                MonthlyIncome = income is > 0 ? Math.Round((decimal)income.Value, 2) : null,
                SubscribedPublications = PText(r, "subscribed_publications")?.Trim(' ', ',', '.'),
                IsDalitFamily = Bool(r, "dalit_family") == true,
                LedgerPageNo = (int?)Long(r, "ledger_page_no") is > 0 and var lp ? lp : null,
                Status = MapFamilyStatus(Str(r, "status"), id),
                Notes = PText(r, "notes"),
            };
            if (!map.TryAdd(id, f)) { _r.Warn("family", id, "Duplicate id", "Duplicate family id; kept the first one."); continue; }
            db.Families.Add(f);
        }
        foreach (var g in map.Values.Where(f => f.FamilyNo is not null).GroupBy(f => f.FamilyNo).Where(g => g.Count() > 1))
            _r.Warn("family", g.First().LegacyId, "Duplicate Athmasthithi No.",
                $"Athmasthithi No. {g.Key} is used by {g.Count()} families (old ids {string.Join(", ", g.Select(f => f.LegacyId))}). Kept as is; correct if needed.");
        _r.Counts["families"] = [rows.Count, map.Count];
        return map;
    }

    private Dictionary<long, Parishioner> ImportParishioners(SqliteConnection src, Dictionary<long, Family> families)
    {
        var rows = Read(src, "parishioner");
        var map = new Dictionary<long, Parishioner>();
        var headByPosition = new HashSet<Parishioner>();
        foreach (var r in rows)
        {
            var id = Long(r, "id") ?? 0;
            var famId = Long(r, "family_id");
            Family? fam = null;
            if (famId is > 0 && !families.TryGetValue(famId.Value, out fam))
                _r.Warn("parishioner", id, "Family not found", $"Belongs to family #{famId}, which does not exist. Imported without a family.");
            var position = PText(r, "family_position");
            var byPosition = string.Equals(position, "Family Head", StringComparison.OrdinalIgnoreCase);
            var blood = PBloodGroup(Str(r, "blood_group"), id);
            var p = new Parishioner
            {
                LegacyId = id,
                Family = fam,
                Name = PText(r, "name") ?? PText(r, "baptismal_name") ?? "(no name)",
                BaptismalName = PText(r, "baptismal_name"),
                NameMalayalam = PText(r, "name_malayalam"),
                Gender = Bool(r, "female") switch { true => Gender.Female, false => Gender.Male, null => null },
                FamilyPosition = position,
                IsFamilyHead = Bool(r, "family_head") == true || byPosition,
                SortOrder = (int)(Long(r, "sort_order") ?? 0),
                DateOfBirth = Date(r, "date_of_birth", "parishioner", id),
                FatherName = PText(r, "name_father"),
                MotherName = PText(r, "name_mother"),
                SpouseName = PText(r, "name_wife"),
                IsMarried = Bool(r, "married") == true,
                BaptismDate = Date(r, "baptism_date", "parishioner", id),
                HolyCommunionDate = PDate(r, "holy_eucharist_details", "parishioner", id),
                ConfirmationDate = Date(r, "confirmation_date", "parishioner", id),
                MarriageDate = Date(r, "marriage_date", "parishioner", id),
                OrdinationDate = PDate(r, "annual_confession", "parishioner", id),
                PiousAssociations = PText(r, "religious_details")?.Trim(' ', ','),
                ReligiousStudy = PText(r, "religious_study"),
                ParishDuties = PText(r, "parish_duties"),
                RepresentsFamily = Bool(r, "represent_family") == true,
                NeedsAttention = Bool(r, "special_attention") == true,
                MarriedAndResiding = Bool(r, "married_and_reside") == true,
                Phone = PText(r, "phone_no"),
                Mobile = PText(r, "mob_no"),
                Email = PText(r, "e_mail"),
                PresentAddress = PText(r, "present_address"),
                Place = PText(r, "place"),
                BloodGroup = blood,
                Education = PText(r, "education"),
                Occupation = PText(r, "occupation") is "-" ? null : PText(r, "occupation"),
                DeathDetails = PText(r, "death_details"),
                Status = MapPersonStatus(Str(r, "status"), id, fam?.Status),
                Notes = PText(r, "notes"),
            };
            if (p.MarriageDate is not null) p.IsMarried = true;
            if (!map.TryAdd(id, p)) { _r.Warn("parishioner", id, "Duplicate id", "Duplicate parishioner id; kept the first one."); continue; }
            if (byPosition) headByPosition.Add(p);
            db.Parishioners.Add(p);
        }
        _r.Counts["parishioners"] = [rows.Count, map.Count];
        PCheckFamilyHeads(map.Values, headByPosition);
        return map;
    }

    private Dictionary<long, BaptismRecord> ImportBaptisms(SqliteConnection src, Dictionary<long, Parishioner> people)
    {
        var rows = Read(src, "baptism_register");
        var map = new Dictionary<long, BaptismRecord>();
        var linked = new Dictionary<Parishioner, long>();
        foreach (var r in rows)
        {
            var id = Long(r, "id") ?? 0;
            Parishioner? person = null;
            var regId = Long(r, "reg_id");
            if (regId is > 0 && people.TryGetValue(regId.Value, out person))
            {
                if (linked.TryGetValue(person, out var other))
                    _r.Warn("baptism_register", id, "Two baptism records for one person", $"{person.Name} already has baptism record #{other}. Both were kept; check which one is correct.");
                else linked[person] = id;
            }
            else _r.Note("Baptism records of people who are not current parishioners (kept, not linked to a person)");

            var page = Double(r, "book_page_no");
            var b = new BaptismRecord
            {
                LegacyId = id,
                Parishioner = person,
                RegistrationNo = Str(r, "registration_no"),
                BookNo = (int?)Long(r, "book_no") is > 0 and var bn ? bn : null,
                PageNo = page is > 0 ? page.Value.ToString("0.##", CultureInfo.InvariantCulture) : null,
                BaptismName = Str(r, "baptism_name") ?? "(no name)",
                PetName = Str(r, "pet_name"),
                Gender = Bool(r, "male") switch { true => Gender.Male, false => Gender.Female, null => null },
                HouseName = Str(r, "house_name"),
                FatherName = Str(r, "name_of_father"),
                MotherName = Str(r, "name_of_mother"),
                DateOfBirth = Date(r, "date_of_birth", "baptism_register", id),
                PlaceOfBirth = Str(r, "place_of_birth"),
                DateOfBaptism = Date(r, "date_of_baptism", "baptism_register", id),
                Parish = Str(r, "parish"),
                Diocese = Str(r, "diocese"),
                Godfather = Str(r, "name_housename_of_godfather"),
                Godmother = Str(r, "name_housename_of_godmother"),
                BaptisedBy = Str(r, "baptised_by"),
                BaptisedAt = Str(r, "baptised_at"),
                Vicar = Str(r, "vicar"),
                FromOtherParish = Str(r, "from_other_parish"),
                ConfirmationInfo = TextDate(r, "confirmation_date", "baptism_register"),
                HolyCommunionInfo = TextDate(r, "holy_communion_date", "baptism_register"),
                Remarks = Str(r, "remarks"),
            };
            b.DateOfConfirmation = LegacyDates.Parse(b.ConfirmationInfo);
            b.DateOfHolyCommunion = LegacyDates.Parse(b.HolyCommunionInfo);
            if (!map.TryAdd(id, b)) { _r.Warn("baptism_register", id, "Duplicate id", "Duplicate baptism id; kept the first one."); continue; }
            db.BaptismRecords.Add(b);
        }
        _r.Counts["baptism_register"] = [rows.Count, map.Count];
        return map;
    }

    // ---------------------------------------------------------------- mapping rules

    private string MapPersonStatus(string? raw, long id, string? familyStatus = null)
    {
        switch (raw?.Trim().ToLowerInvariant())
        {
            case null or "": return PersonStatus.Active;
            case "deceased" or "dead" or "death": return PersonStatus.Deceased;
            case "transfered" or "transferred": _r.Note($"Person status '{raw}' → Transferred out"); return PersonStatus.TransferredOut;
            case "transfer" when familyStatus == FamilyStatus.TransferredOut:
                _r.Note("Person status 'transfer' in a transferred family → Transferred out"); return PersonStatus.TransferredOut;
            case "transfer": _r.Note("Person status 'transfer' (\"To transfer\") → To be transferred"); return PersonStatus.ToTransfer;
            case "temp_transfer" or "temp_transfered" or "temp_transferred" or "temporary transfer":
                _r.Note($"Person status '{raw}' → Temporarily transferred"); return PersonStatus.TempTransferred;
            case "married": _r.Note("Person status 'Married' → MarriedOut (married and left the family)"); return PersonStatus.MarriedOut;
            default: _r.Warn("parishioner", id, "Unknown status", $"Unknown status '{raw}'; set to Active."); return PersonStatus.Active;
        }
    }

    private string MapFamilyStatus(string? raw, long id)
    {
        switch (raw?.Trim().ToLowerInvariant())
        {
            case null or "": return FamilyStatus.Active;
            case "transfer" or "transfered" or "transferred": return FamilyStatus.TransferredOut;
            case "temp_transfer" or "temp_transfered" or "temp_transferred" or "temporary transfer": return FamilyStatus.TempTransferred;
            default: _r.Warn("family", id, "Unknown status", $"Unknown status '{raw}'; set to Active."); return FamilyStatus.Active;
        }
    }

    // ---------------------------------------------------------------- legacy reading helpers

    private List<Dictionary<string, object?>> Read(SqliteConnection src, string table)
    {
        using var check = src.CreateCommand();
        check.CommandText = "SELECT count(*) FROM sqlite_master WHERE type='table' AND name=$t";
        check.Parameters.AddWithValue("$t", table);
        if (Convert.ToInt64(check.ExecuteScalar()) == 0)
        {
            _r.MissingTablesOrColumns.Add($"table '{table}' not found");
            return [];
        }
        using var cmd = src.CreateCommand();
        cmd.CommandText = $"SELECT * FROM \"{table}\"";
        using var rd = cmd.ExecuteReader();
        var rows = new List<Dictionary<string, object?>>();
        while (rd.Read())
        {
            var row = new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
            for (var i = 0; i < rd.FieldCount; i++) row[rd.GetName(i)] = rd.IsDBNull(i) ? null : rd.GetValue(i);
            rows.Add(row);
        }
        return rows;
    }

    private string? Str(Dictionary<string, object?> r, string col)
    {
        if (!r.TryGetValue(col, out var v)) { MissingColumn(col); return null; }
        var s = Convert.ToString(v, CultureInfo.InvariantCulture)?.Trim();
        return string.IsNullOrEmpty(s) ? null : s;
    }

    private long? Long(Dictionary<string, object?> r, string col)
    {
        var s = Str(r, col);
        if (s is null) return null;
        if (long.TryParse(s, NumberStyles.Integer, CultureInfo.InvariantCulture, out var l)) return l;
        if (double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out var d)) return (long)d;
        return null;
    }

    private double? Double(Dictionary<string, object?> r, string col) =>
        double.TryParse(Str(r, col), NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? d : null;

    private bool? Bool(Dictionary<string, object?> r, string col) => Str(r, col)?.ToLowerInvariant() switch
    {
        "1" or "t" or "true" or "y" or "yes" => true,
        "0" or "f" or "false" or "n" or "no" => false,
        _ => null,
    };

    private static readonly string[] DateFormats = ["yyyy-MM-dd", "yyyy-M-d", "dd/MM/yyyy", "d/M/yyyy", "dd-MM-yyyy"];

    private DateOnly? Date(Dictionary<string, object?> r, string col, string table, long id)
    {
        var s = Str(r, col);
        if (s is null) return null;
        if (s.StartsWith("1000-01-01")) { _r.Note($"Unknown date placeholder 1000-01-01 → empty ({table}.{col})"); return null; }
        if (s.Length > 10 && s[10] is ' ' or 'T') s = s[..10];
        if (DateOnly.TryParseExact(s, DateFormats, CultureInfo.InvariantCulture, DateTimeStyles.None, out var d) && d.Year is >= 1800 and <= 2100)
            return d;
        _r.Warn(table, id, "Invalid date", $"Invalid {col} '{s}'; left empty. Please correct it.");
        return null;
    }

    /// <summary>Free-text date fields: keep the text, but drop the old "unknown" placeholders (01/01/1000, 1000-01-01).</summary>
    private string? TextDate(Dictionary<string, object?> r, string col, string table)
    {
        var s = Str(r, col);
        if (s is not null && (s.StartsWith("1000-01-01") || s.StartsWith("01/01/1000") || s.StartsWith("01-01-1000")))
        {
            _r.Note($"Unknown date placeholder 1000-01-01 → empty ({table}.{col})");
            return null;
        }
        return s;
    }

    private readonly HashSet<string> _missingCols = [];
    private void MissingColumn(string col)
    {
        if (_missingCols.Add(col)) _r.MissingTablesOrColumns.Add($"column '{col}' not found (older/newer version?)");
    }
}

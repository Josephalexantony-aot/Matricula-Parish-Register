using System.Globalization;
using Microsoft.Data.Sqlite;
using Cdms.Api.Data;
using Cdms.Api.Services;

namespace Cdms.Api.Import;

// Parish extras (religious members, ward units, foranes, relations) and institutions
// (institutions, convent, pious organisations, Sunday school, family groups). Spec: docs/legacy/01-parish-core.md.
public partial class LegacyImporter
{
    partial void ImportParishExtra(SqliteConnection src)
    {
        // ---- religious_member (40 rows, all linked to a parishioner)
        PImport(src, "religious_member", "religious members", (r, id) =>
        {
            var m = new ReligiousMember
            {
                LegacyId = id,
                Name = PText(r, "name") ?? "(no name)",
                ParishionerId = PPerson(r, "parishioner_id", "religious_member", id),
                Category = POpt(r, "member_category"),
                Congregation = PText(r, "congregation"),
                OrdinationDate = PDate(r, "date_of_ordination", "religious_member", id),
                ProfessionDate = PDate(r, "date_of_profession", "religious_member", id),
                Phone = PText(r, "phone_no"),
                PresentAddress = PText(r, "present_address"),
                FeastMonth = PMonth(POpt(r, "feast_month")),
                FeastDay = (int?)POptLong(r, "feast_day") is >= 1 and <= 31 and var fd ? fd : null,
                EntryDate = PDate(r, "entry_date", "religious_member", id),
                SortOrder = (int)(Long(r, "sort_order") ?? 0),
                Notes = PText(r, "notes"),
            };
            if (m.ParishionerId is null) _r.Note("Religious members not linked to a parishioner");
            return m;
        });

        // ---- ward_unit: families refer to it by unit number
        PImport(src, "ward_unit", "ward units", (r, id) =>
        {
            var wardNo = (int?)Long(r, "ward_no");
            Ward? ward = null;
            if (wardNo is > 0 && !_wards.TryGetValue(wardNo.Value, out ward))
                _r.Warn("ward_unit", id, "Ward not found", $"Ward number {wardNo} does not exist; unit left without a ward.");
            return new WardUnit
            {
                LegacyId = id, WardId = ward?.Id, UnitNo = (int?)Long(r, "unit_no"),
                Name = PText(r, "unit_name") ?? $"Unit {Long(r, "unit_no")}",
                UnitLeaders = PText(r, "unit_leaders"), PrayerMeetings = PText(r, "prayer_meetings"), Notes = PText(r, "notes"),
            };
        });

        PImport(src, "forane", "foranes", (r, id) => new Forane
        {
            LegacyId = id, Name = PText(r, "name") ?? "(no name)", Place = PText(r, "place"), Phone = PText(r, "phone_no"),
            Address = PText(r, "address"), EstablishedYear = (int?)Long(r, "established_year") is > 0 and var y ? y : null, Notes = PText(r, "notes"),
        });

        PImport<ParishionerRelation>(src, "per_relations", "relations", (r, id) =>
        {
            var a = PPerson(r, "personal_id", "per_relations", id);
            var b = PPerson(r, "relative_id", "per_relations", id);
            if (a is null && b is null) { _r.Warn("per_relations", id, "People not found", "Neither person of this relation exists; skipped."); return null; }
            return new ParishionerRelation { LegacyId = id, ParishionerId = a, RelativeId = b, RelationType = PText(r, "relation_type") ?? "Relative" };
        });

        // Archive / unused tables: nothing to carry over unless rows exist (they are empty in known installs).
        foreach (var t in new[] { "removed_family", "removed_parishioner", "parishioner_events", "family_register", "data_form" })
        {
            var n = PCountRows(src, t);
            if (n > 0 && t == "data_form") _r.Note($"data_form: {n} raw 'New Entry with Registers' submissions not imported (their data is in parishioner and the registers)");
            else if (n > 0) _r.Warn(t, null, "Not imported", $"{n} rows in old table '{t}' were not imported; tell the developer if they are needed.");
        }
    }

    partial void ImportInstitutions(SqliteConnection src)
    {
        var institutions = PImport(src, "institutions", "institutions", (r, id) => new Institution
        {
            LegacyId = id, Name = PText(r, "name") ?? "(no name)", Type = PText(r, "type"), Administration = PText(r, "administration"),
            YearOfEstablishment = (int?)Long(r, "year_of_establishment") is > 0 and var y ? y : null,
            Phone = PText(r, "phone_no"), Email = PText(r, "e_mail"), Website = PText(r, "www_address"), Address = PText(r, "address"),
            EntryDate = PDate(r, "entry_date", "institutions", id), Notes = PText(r, "notes"),
        });

        PImport(src, "institution_members", "institution members", (r, id) =>
        {
            var instId = Long(r, "institution_id");
            Institution? inst = null;
            if (instId is > 0 && !institutions.TryGetValue(instId.Value, out inst))
                _r.Warn("institution_members", id, "Institution not found", $"Institution #{instId} does not exist; imported without an institution.");
            var fees = Double(r, "fees_paid");
            return new InstitutionMember
            {
                LegacyId = id, InstitutionId = inst?.Id, Name = PText(r, "name") ?? "(no name)", FamilyName = PText(r, "family_name"),
                Phone = PText(r, "phone_no"), Address = PText(r, "address"),
                DateOfBirth = PDate(r, "date_of_birth", "institution_members", id), JoiningDate = PDate(r, "joining_date", "institution_members", id),
                FeesPaid = fees is > 0 ? Math.Round((decimal)fees.Value, 2) : null, Notes = PText(r, "notes"),
            };
        });

        PImport(src, "convent_member", "convent members", (r, id) => new ConventMember
        {
            LegacyId = id, Name = PText(r, "name") ?? "(no name)", Parish = PText(r, "parish"), Phone = PText(r, "phone_no"),
            DateOfBirth = PDate(r, "date_of_birth", "convent_member", id),
            FirstProfessionDate = PDate(r, "date_of_first_profession", "convent_member", id),
            FinalProfessionDate = PDate(r, "date_of_final_profession", "convent_member", id),
            FromDate = PDate(r, "from_date", "convent_member", id), ToDate = TextDate(r, "to_date", "convent_member") is var td ? td : null, DateTo = LegacyDates.Parse(td),
            FeastMonth = PMonth(POpt(r, "feast_month")), FeastDay = (int?)POptLong(r, "feast_day") is >= 1 and <= 31 and var fd ? fd : null,
            Notes = PText(r, "notes"),
        });

        var orgs = PImport(src, "pious_organizations", "pious organisations", (r, id) => new PiousOrganization
        {
            LegacyId = id, Name = PText(r, "name") ?? "(no name)", Type = PText(r, "type"), Administration = PText(r, "administration"),
            YearOfEstablishment = (int?)Long(r, "year_of_establishment") is > 0 and var y ? y : null,
            Phone = PText(r, "phone_no"), Address = PText(r, "address"), EntryDate = PDate(r, "entry_date", "pious_organizations", id), Notes = PText(r, "notes"),
        });

        PImport(src, "pious_org_member", "pious organisation members", (r, id) =>
        {
            var orgId = Long(r, "org_id");
            PiousOrganization? org = null;
            if (orgId is > 0 && !orgs.TryGetValue(orgId.Value, out org))
                _r.Warn("pious_org_member", id, "Organisation not found", $"Organisation #{orgId} does not exist; imported without an organisation.");
            return new PiousOrgMember
            {
                LegacyId = id, OrganizationId = org?.Id, Name = PText(r, "name") ?? "(no name)", Address = PText(r, "address"),
                StartDate = PDate(r, "start_date", "pious_org_member", id), IsActive = Bool(r, "active") != false, Notes = PText(r, "notes"),
            };
        });

        PImport(src, "sunday_school_staff", "Sunday school staff", (r, id) => new SundaySchoolStaff
        {
            LegacyId = id, Prefix = PText(r, "prefix"), Name = PText(r, "name") ?? "(no name)", HouseName = PText(r, "house_name"),
            Class = PText(r, "class"), Subject = PText(r, "subject"), Division = PText(r, "section"), Qualifications = PText(r, "qualifications"),
            DateOfBirth = PDate(r, "date_of_birth", "sunday_school_staff", id), JoiningDate = PDate(r, "joining_date", "sunday_school_staff", id),
            Phone = PText(r, "phone_no"), Address = PText(r, "address"), Notes = PText(r, "notes"),
        });

        PImport(src, "sunday_school_students", "Sunday school students", (r, id) => new SundaySchoolStudent
        {
            LegacyId = id, Name = PText(r, "name") ?? PText(r, "baptism_name") ?? "(no name)", BaptismName = PText(r, "baptism_name"),
            HouseName = PText(r, "house_name"), ParishionerId = PPerson(r, "reg_id", "sunday_school_students", id),
            Class = PText(r, "class"), Batch = (int?)Long(r, "batch") is > 0 and var b ? b : null,
            DateOfBirth = PDate(r, "date_of_birth", "sunday_school_students", id), ParentsName = PText(r, "parents_name"),
            ParentsPhone = PText(r, "phone"), Phone = PText(r, "phone_no"), Address = PText(r, "address"),
            EntryDate = PDate(r, "entry_date", "sunday_school_students", id),
        });

        // family_groups / group_members: the old programs and the database schema disagree (active, member_id may be missing).
        var groups = PImport(src, "family_groups", "family groups", (r, id) => new FamilyGroup
        {
            LegacyId = id, Title = PText(r, "title") ?? "(no title)", Description = PText(r, "description"),
            IsActive = POpt(r, "active") is not ("0" or "f" or "false"), Notes = PText(r, "notes"),
        });

        PImport(src, "group_members", "group members", (r, id) =>
        {
            var gid = Long(r, "group_id");
            FamilyGroup? group = null;
            if (gid is > 0 && !groups.TryGetValue(gid.Value, out group))
                _r.Warn("group_members", id, "Group not found", $"Group #{gid} does not exist; imported without a group.");
            Family? fam = null;
            var fid = Long(r, "family_id");
            if (fid is > 0 && !_families.TryGetValue(fid.Value, out fam))
                _r.Warn("group_members", id, "Family not found", $"Family #{fid} does not exist.");
            Parishioner? person = null;
            if (POptLong(r, "member_id") is > 0 and var mid) _people.TryGetValue(mid, out person);
            var receipts = Double(r, "receipts");
            return new GroupMember
            {
                LegacyId = id, GroupId = group?.Id, FamilyId = fam?.Id, ParishionerId = person?.Id,
                Name = person?.Name ?? fam?.Name ?? "(unknown)",
                Receipts = receipts is > 0 ? Math.Round((decimal)receipts.Value, 2) : null, Notes = PText(r, "notes"),
            };
        });
    }

    // ---------------------------------------------------------------- helpers (prefixed P… to avoid clashes with other areas)

    /// <summary>Reads a table and adds one record per row (null = skip). Returns legacy id → record.</summary>
    private Dictionary<long, T> PImport<T>(SqliteConnection src, string table, string label, Func<Dictionary<string, object?>, long, T?> make) where T : Record
    {
        var map = new Dictionary<long, T>();
        if (PCountRows(src, table) < 0) { _r.MissingTablesOrColumns.Add($"table '{table}' not found"); _r.Counts[table] = [0, 0]; return map; }
        var rows = Read(src, table);
        foreach (var r in rows)
        {
            var id = Long(r, "id") ?? 0;
            var rec = make(r, id);
            if (rec is null) continue;
            if (!map.TryAdd(id, rec)) { _r.Warn(table, id, "Duplicate id", $"Duplicate id in {label}; kept the first one."); continue; }
            db.Add(rec);
        }
        _r.Counts[table] = [rows.Count, map.Count];
        return map;
    }

    /// <summary>Row count, or -1 when the table does not exist (no report entry).</summary>
    private static long PCountRows(SqliteConnection src, string table)
    {
        using var check = src.CreateCommand();
        check.CommandText = "SELECT count(*) FROM sqlite_master WHERE type='table' AND name=$t";
        check.Parameters.AddWithValue("$t", table);
        if (Convert.ToInt64(check.ExecuteScalar()) == 0) return -1;
        using var cmd = src.CreateCommand();
        cmd.CommandText = $"SELECT count(*) FROM \"{table}\"";
        return Convert.ToInt64(cmd.ExecuteScalar());
    }

    /// <summary>Legacy parishioner id column → new parishioner id; warns when the person no longer exists.</summary>
    private Guid? PPerson(Dictionary<string, object?> r, string col, string table, long id)
    {
        var pid = Long(r, col);
        if (pid is not > 0) return null;
        if (_people.TryGetValue(pid.Value, out var p)) return p.Id;
        _r.Warn(table, id, "Parishioner not found", $"Linked parishioner #{pid} does not exist; imported without the link.");
        return null;
    }

    /// <summary>Text with the old system's HTML-ish escapes (#39; for ' etc.) decoded.</summary>
    private string? PText(Dictionary<string, object?> r, string col)
    {
        var s = Str(r, col);
        if (s is null || !s.Contains('#')) return s;
        var d = s.Replace("#39;", "'").Replace("#34;", "\"").Replace("#38;", "&").Replace("#60;", "<").Replace("#62;", ">").Replace("#92;", "\\").Trim();
        if (d != s) _r.Note("Old text escapes (#39; etc.) decoded");
        return d.Length == 0 ? null : d;
    }

    /// <summary>Optional column (differs between old versions): no "missing column" report.</summary>
    private string? POpt(Dictionary<string, object?> r, string col) => r.ContainsKey(col) ? PText(r, col) : null;

    private long? POptLong(Dictionary<string, object?> r, string col) => r.ContainsKey(col) ? Long(r, col) : null;

    /// <summary>Date kept as text in the old system (dd/mm/yyyy or yyyy-mm-dd, "01/01/1000" = unknown).</summary>
    private DateOnly? PDate(Dictionary<string, object?> r, string col, string table, long id) =>
        TextDate(r, col, table) is null ? null : Date(r, col, table, id);

    private static readonly string[] MonthNames = CultureInfo.InvariantCulture.DateTimeFormat.MonthNames[..12];

    private static string? PMonth(string? raw)
    {
        if (raw is null) return null;
        if (int.TryParse(raw, out var n) && n is >= 1 and <= 12) return MonthNames[n - 1];
        return MonthNames.FirstOrDefault(m => m.StartsWith(raw.Trim()[..Math.Min(3, raw.Trim().Length)], StringComparison.OrdinalIgnoreCase)) ?? raw;
    }

    private string? PBloodGroup(string? raw, long id)
    {
        if (raw is null) return null;
        var s = raw.ToUpperInvariant().Replace(" ", "").Replace("POSITIVE", "+").Replace("NEGATIVE", "-").Replace("VE", "");
        if (Modules.Catalog.BloodGroups.Contains(s)) { if (s != raw) _r.Note("Blood group spelling normalised (e.g. 'B+ve' → 'B+')"); return s; }
        _r.Warn("parishioner", id, "Unknown blood group", $"Blood group '{raw}' is not recognised; left empty.");
        return null;
    }

    /// <summary>
    /// The old system records the head of family three ways (family.head_person text, family_position 'Family Head',
    /// family_head flag) and they disagree. Nothing is changed here; disagreements are reported for staff to settle.
    /// </summary>
    private void PCheckFamilyHeads(IEnumerable<Parishioner> people, HashSet<Parishioner> headByPosition)
    {
        foreach (var g in people.Where(p => p.Family is not null && p.Status == PersonStatus.Active).GroupBy(p => p.Family!))
        {
            var f = g.Key;
            if (f.Status != FamilyStatus.Active) continue;
            var heads = g.Where(p => p.IsFamilyHead).ToList();
            if (heads.Count == 0)
                _r.Warn("family", f.LegacyId, "No head of family", $"No current member of family '{f.Name}' is marked as head of family. Open a member and tick 'Head of family'.");
            else if (heads.Count > 1)
                _r.Warn("family", f.LegacyId, "Several heads of family", $"{heads.Count} current members of family '{f.Name}' are marked as head of family. Tick 'Head of family' on the right one to clear the others.");
            else if (!string.IsNullOrWhiteSpace(f.HeadPerson) && !PSameName(f.HeadPerson, heads[0].Name) && !PSameName(f.HeadPerson, heads[0].BaptismalName))
                _r.Warn("family", f.LegacyId, "Head name differs", $"Family '{f.Name}': the head name on the family record differs from the member marked as head. Check which is correct.");
            foreach (var p in g.Where(p => p.IsFamilyHead && !headByPosition.Contains(p)))
                _r.Note("Member flagged as family head but family position is not 'Family Head' (kept as head)");
        }
    }

    private static bool PSameName(string? a, string? b)
    {
        static string N(string? s) => new string((s ?? "").Where(char.IsLetter).ToArray()).ToLowerInvariant();
        var x = N(a); var y = N(b);
        return x.Length > 0 && y.Length > 0 && (x == y || x.StartsWith(y) || y.StartsWith(x));
    }
}

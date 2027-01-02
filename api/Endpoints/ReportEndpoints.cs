using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;
using Cdms.Api.Modules;

namespace Cdms.Api.Endpoints;

public static class ReportEndpoints
{
    public static void MapReports(this WebApplication app)
    {
        // The old "Reports" page: counts of families, members and every register, optionally for a date range.
        // Register counts are entries whose own date (baptism date, marriage date, …) falls in the range; entries that
        // have no date are counted only when no range is given, and are always reported separately.
        app.MapGet("/api/reports/summary", async (ParishDbContext db, ModuleRegistry reg, DateOnly? from, DateOnly? to) =>
        {
            static async Task<int> Total(IModuleHandler h, ParishDbContext db, Dictionary<string, string> filters)
            {
                var list = await h.ListAsync(db, new ListQuery(null, 1, 1, null, null, filters));
                return (int)list.GetType().GetProperty("total")!.GetValue(list)!;
            }
            var ranged = from is not null || to is not null;

            var people = new List<object>
            {
                Row("families", "No. of Families", await db.Families.CountAsync(f => f.Status == FamilyStatus.Active), "/families", "Current families"),
                Row("members", "No. of Members", await db.Parishioners.CountAsync(p => p.Status == PersonStatus.Active), "/parishioners?status=Active", "Current members"),
                Row("transferredFamilies", "No. of Transferred Families", await db.Families.CountAsync(f => f.Status == FamilyStatus.TransferredOut), "/families?status=TransferredOut", null),
                Row("transferredMembers", "No. of Transferred Members", await db.Parishioners.CountAsync(p => p.Status == PersonStatus.TransferredOut), "/parishioners?status=TransferredOut", "Already moved away"),
                Row("toTransfer", "Members to be Transferred", await db.Parishioners.CountAsync(p => p.Status == PersonStatus.ToTransfer), "/parishioners?status=ToTransfer", "Marked for transfer, not yet moved"),
                Row("deceased", "Deceased Members", await db.Parishioners.CountAsync(p => p.Status == PersonStatus.Deceased), "/parishioners?status=Deceased", null),
            };
            if (reg.TryGet("religiousMembers", out var rel))
                people.Add(Row("religious", "No. of Religious Members", await Total(rel, db, []), "/m/religiousMembers", null));

            // Old wording, old order (the old page had no Family Tomb line; it is added at the end). The Christian Initiation register was removed.
            string[] order = ["baptisms", "confirmations", "communions", "betrothals", "marriages", "deaths", "transfers", "tombs"];
            var labels = new Dictionary<string, string>
            {
                ["baptisms"] = "Baptisms", ["confirmations"] = "Confirmations", ["communions"] = "Holy Communions", ["betrothals"] = "Betrothals",
                ["marriages"] = "Marriages", ["deaths"] = "Deaths", ["transfers"] = "Transfer Registered",
                ["tombs"] = "Family Tombs",
            };
            var registers = new List<object>();
            foreach (var key in order)
            {
                if (!reg.TryGet(key, out var h)) continue;
                var dateKey = h.Def.DefaultSort;
                var total = await Total(h, db, []);
                // dates before 1800 are not valid dates in this system
                var dated = await Total(h, db, new() { [dateKey + "From"] = "1800-01-01", [dateKey + "To"] = "2200-12-31" });
                var inRange = total;
                if (ranged)
                {
                    var f = new Dictionary<string, string>();
                    if (from is not null) f[dateKey + "From"] = from.Value.ToString("yyyy-MM-dd");
                    if (to is not null) f[dateKey + "To"] = to.Value.ToString("yyyy-MM-dd");
                    inRange = await Total(h, db, f);
                }
                registers.Add(new { key, label = labels[key], title = h.Def.Title, value = inRange, total, undated = total - dated, link = $"/m/{key}" });
            }
            return new { from, to, ranged, people, registers };

            static object Row(string key, string label, int value, string link, string? note) => new { key, label, value, link, note };
        });

        // Numbers for the Reports page charts: sacraments per year, members by age group and by gender.
        app.MapGet("/api/reports/insights", async (ParishDbContext db, ModuleRegistry reg, int years = 10) =>
        {
            years = Math.Clamp(years, 3, 25);
            var thisYear = DateTime.Today.Year;
            string[] keys = ["baptisms", "confirmations", "communions", "marriages", "deaths"];
            var byYear = new List<Dictionary<string, object>>();
            for (var y = thisYear - years + 1; y <= thisYear; y++)
            {
                var row = new Dictionary<string, object> { ["year"] = y };
                foreach (var key in keys)
                {
                    if (!reg.TryGet(key, out var h)) { row[key] = 0; continue; }
                    var dateKey = h.Def.DefaultSort;
                    var list = await h.ListAsync(db, new ListQuery(null, 1, 1, null, null,
                        new() { [dateKey + "From"] = $"{y}-01-01", [dateKey + "To"] = $"{y}-12-31" }));
                    row[key] = (int)list.GetType().GetProperty("total")!.GetValue(list)!;
                }
                byYear.Add(row);
            }

            // Active members only, ages as on the dashboard: children under 13, youth 13-17, adults 18+ (here split at 60).
            var today = DateOnly.FromDateTime(DateTime.Today);
            var active = db.Parishioners.AsNoTracking().Where(p => p.Status == PersonStatus.Active);
            var births = await active.Where(p => p.DateOfBirth != null).Select(p => p.DateOfBirth!.Value).ToListAsync();
            var ages = births.Select(b => { var a = today.Year - b.Year; return b > today.AddYears(-a) ? a - 1 : a; }).ToList();
            var ageGroups = new object[]
            {
                new { key = "children", label = "Children (under 13)", count = ages.Count(a => a < 13) },
                new { key = "youth", label = "Youth (13-17)", count = ages.Count(a => a is >= 13 and < 18) },
                new { key = "adults", label = "Adults (18-59)", count = ages.Count(a => a is >= 18 and < 60) },
                new { key = "seniors", label = "Seniors (60+)", count = ages.Count(a => a >= 60) },
                new { key = "unknown", label = "Age not recorded", count = await active.CountAsync(p => p.DateOfBirth == null) },
            };
            var gender = new
            {
                male = await active.CountAsync(p => p.Gender == Gender.Male),
                female = await active.CountAsync(p => p.Gender == Gender.Female),
                other = await active.CountAsync(p => p.Gender != Gender.Male && p.Gender != Gender.Female),
            };
            return new { byYear, ageGroups, gender };
        });

        // Families with their ward, for printed / downloaded lists (e.g. a ward collection sheet).
        // wardIds: comma-separated ward ids (empty = all wards); status: "Active" (default), "all", or a family status.
        // Members for the printed member list: the Members page's filters (search, gender, status, blood group, education,
        // married, head of family, UOR, family) plus wards. Filtering by ward is by the member's family.
        app.MapGet("/api/reports/members", async (ParishDbContext db, string? q, string? gender, string? status, string? bloodGroup, string? education,
            bool? isMarried, bool? isFamilyHead, bool? needsAttention, Guid? familyId, string? wardIds, bool noWard = true) =>
        {
            var query = db.Parishioners.AsNoTracking();
            if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase)) query = query.Where(p => p.Status == status);
            if (!string.IsNullOrWhiteSpace(gender)) query = query.Where(p => p.Gender == gender);
            if (!string.IsNullOrWhiteSpace(bloodGroup)) query = query.Where(p => p.BloodGroup == bloodGroup);
            if (!string.IsNullOrWhiteSpace(education)) query = query.Where(p => p.Education == education);
            if (isMarried is { } m) query = query.Where(p => p.IsMarried == m);
            if (isFamilyHead is { } h) query = query.Where(p => p.IsFamilyHead == h);
            if (needsAttention is { } na) query = query.Where(p => p.NeedsAttention == na);
            if (familyId is { } fid) query = query.Where(p => p.FamilyId == fid);
            var wards = (wardIds ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Select(x => Guid.TryParse(x, out var g) ? g : (Guid?)null).OfType<Guid>().ToList();
            if (wards.Count > 0)
                query = noWard ? query.Where(p => p.Family == null || p.Family.WardId == null || wards.Contains(p.Family.WardId.Value))
                               : query.Where(p => p.Family != null && p.Family.WardId != null && wards.Contains(p.Family.WardId.Value));
            if (!string.IsNullOrWhiteSpace(q))
            {
                var t = q.Trim().ToLower();
                query = query.Where(p => (p.Name != null && p.Name.ToLower().Contains(t)) || (p.BaptismalName != null && p.BaptismalName.ToLower().Contains(t))
                    || (p.Family != null && p.Family.Name.ToLower().Contains(t)));
            }
            var today = DateOnly.FromDateTime(DateTime.Today);
            var rows = await query.Select(p => new
            {
                p.Id, p.Name, p.BaptismalName, p.Gender, p.Status, p.DateOfBirth, p.BloodGroup, p.Phone, p.Mobile, p.Email, p.Education, p.Occupation,
                p.FamilyPosition, p.IsFamilyHead, p.SortOrder,
                familyName = p.Family == null ? null : p.Family.Name, familyNo = p.Family == null ? null : p.Family.FamilyNo, houseNo = p.Family == null ? null : p.Family.HouseNo,
                wardNo = p.Family == null || p.Family.Ward == null ? (int?)null : p.Family.Ward.WardNo,
            }).ToListAsync();
            return Results.Ok(rows
                .OrderBy(r => r.wardNo ?? int.MaxValue).ThenBy(r => r.familyNo ?? int.MaxValue).ThenBy(r => r.SortOrder).ThenBy(r => r.Name)
                .Select(r => new
                {
                    r.Id, r.Name, r.BaptismalName, r.Gender, r.Status, r.DateOfBirth, r.BloodGroup, r.Education, r.Occupation, r.familyName, r.houseNo, r.wardNo,
                    relation = r.IsFamilyHead ? "Head" : r.FamilyPosition,
                    phone = string.Join(", ", new[] { r.Mobile, r.Phone }.Where(x => !string.IsNullOrWhiteSpace(x))),
                    r.Email,
                    age = r.DateOfBirth is { } d ? today.Year - d.Year - (today < d.AddYears(today.Year - d.Year) ? 1 : 0) : (int?)null,
                }));
        });

        // Members marked "Needs attention (UOR)": name, family, ward, age and the notes saying what needs attention.
        // status: current members (default) or "all". Filtering by ward and searching is done on the page.
        // Religious members list: each member's family and its head (the "Member" link repeated the name) — religious member id → family.
        app.MapGet("/api/reports/religious-families", async (ParishDbContext db) =>
        {
            var rows = await (from r in db.Set<ReligiousMember>().AsNoTracking()
                              join p in db.Parishioners.AsNoTracking() on r.ParishionerId equals p.Id
                              where p.Family != null
                              select new { r.Id, familyId = p.FamilyId, familyName = p.Family!.Name, headPerson = p.Family.HeadPerson }).ToListAsync();
            return Results.Ok(rows.GroupBy(x => x.Id).ToDictionary(g => g.Key.ToString(), g => g.First()));
        });

        // Marriage Register list and print: each couple's phone numbers — the groom's and the bride's mobile (or phone), else their
        // family's phone; one number shown once. Marriage id → "number, number".
        app.MapGet("/api/reports/marriage-phones", async (ParishDbContext db) =>
        {
            var people = await db.Parishioners.AsNoTracking()
                .Select(p => new { p.Id, n = p.Mobile ?? p.Phone, fam = p.Family != null ? p.Family.Phone : null }).ToDictionaryAsync(p => p.Id);
            var families = await db.Families.AsNoTracking().Where(f => f.Phone != null).ToDictionaryAsync(f => f.Id, f => f.Phone);
            var rows = await db.Set<MarriageRecord>().AsNoTracking()
                .Select(m => new { m.Id, m.GroomParishionerId, m.GroomFamilyId, m.BrideParishionerId, m.BrideFamilyId }).ToListAsync();
            string? Of(Guid? pid, Guid? fid) =>
                pid is { } a && people.TryGetValue(a, out var x) && !string.IsNullOrWhiteSpace(x.n ?? x.fam) ? (x.n ?? x.fam)!.Trim()
                : fid is { } f && families.TryGetValue(f, out var fp) && !string.IsNullOrWhiteSpace(fp) ? fp!.Trim() : null;
            var result = new Dictionary<string, string>();
            foreach (var m in rows)
            {
                var nums = new[] { Of(m.GroomParishionerId, m.GroomFamilyId), Of(m.BrideParishionerId, m.BrideFamilyId) }
                    .Where(n => n != null).Distinct().ToList();
                if (nums.Count > 0) result[m.Id.ToString()] = string.Join(", ", nums);
            }
            return Results.Ok(result);
        });

        app.MapGet("/api/reports/uor-members", async (ParishDbContext db, string? status) =>
        {
            var query = db.Parishioners.AsNoTracking().Where(p => p.NeedsAttention);
            if (!string.Equals(status, "all", StringComparison.OrdinalIgnoreCase)) query = query.Where(p => p.Status == PersonStatus.Active);
            var today = DateOnly.FromDateTime(DateTime.Today);
            var rows = await query
                .Select(p => new
                {
                    p.Id, p.Name, p.BaptismalName, p.Gender, p.Status, p.DateOfBirth, p.Phone, p.Mobile, p.Notes,
                    familyId = p.FamilyId, familyName = p.Family == null ? null : p.Family.Name, familyNo = p.Family == null ? null : p.Family.FamilyNo,
                    houseNo = p.Family == null ? null : p.Family.HouseNo,
                    wardId = p.Family == null ? null : p.Family.WardId,
                    wardNo = p.Family == null || p.Family.Ward == null ? (int?)null : p.Family.Ward.WardNo,
                    wardName = p.Family == null || p.Family.Ward == null ? null : p.Family.Ward.Name,
                })
                .ToListAsync();
            return Results.Ok(rows
                .OrderBy(r => r.wardNo ?? int.MaxValue).ThenBy(r => r.familyNo ?? int.MaxValue).ThenBy(r => r.Name)
                .Select(r => new
                {
                    r.Id, r.Name, r.BaptismalName, r.Gender, r.Status, r.Phone, r.Mobile, r.Notes, r.familyId, r.familyName, r.familyNo, r.houseNo,
                    r.wardId, r.wardNo, r.wardName,
                    age = r.DateOfBirth is { } d ? today.Year - d.Year - (today < d.AddYears(today.Year - d.Year) ? 1 : 0) : (int?)null,
                }));
        });

        app.MapGet("/api/reports/families", async (ParishDbContext db, string? wardIds, string? status, bool noWard = true) =>
        {
            var query = db.Families.AsNoTracking();
            var st = string.IsNullOrWhiteSpace(status) ? FamilyStatus.Active : status;
            if (!st.Equals("all", StringComparison.OrdinalIgnoreCase)) query = query.Where(f => f.Status == st);

            var ids = (wardIds ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Select(s => Guid.TryParse(s, out var g) ? g : (Guid?)null).OfType<Guid>().ToList();
            if (ids.Count > 0)
                query = noWard ? query.Where(f => f.WardId == null || ids.Contains(f.WardId.Value)) : query.Where(f => f.WardId != null && ids.Contains(f.WardId.Value));

            var rows = await query
                .Select(f => new
                {
                    f.Id, f.FamilyNo, f.Name, f.NameMalayalam, f.HeadPerson, f.HouseNo, f.Place, f.Phone, f.Address, f.Status, f.AadhaarNo,
                    wardId = f.WardId,
                    wardNo = f.Ward == null ? (int?)null : f.Ward.WardNo,
                    wardName = f.Ward == null ? null : f.Ward.Name,
                    members = f.Members.Count(m => m.Status == PersonStatus.Active),
                })
                .ToListAsync();
            // Ordered by ward, then family number (families without a number last), then name.
            return rows.OrderBy(r => r.wardNo ?? int.MaxValue).ThenBy(r => r.FamilyNo ?? int.MaxValue).ThenBy(r => r.Name, StringComparer.CurrentCultureIgnoreCase);
        });

        // The Athmasthithi book (the old system's "Athmasthithi Report"): each family with its register details and its
        // members' dates. wardIds / status as above (status "Active" = current families); ids: particular families
        // (comma-separated; then the wards are not used). As JSON (for the screen) and as a PDF (opens in Adobe).
        app.MapGet("/api/reports/athmasthithi", async (ParishDbContext db, string? wardIds, string? status, string? ids, bool noWard = true) =>
            await AthmasthithiBook.LoadAsync(db, wardIds, status, ids, noWard));
        // print=false: for the preview on the page (the file does not ask Adobe to print when opened)
        app.MapGet("/api/reports/athmasthithi.pdf", async (ParishDbContext db, string? wardIds, string? status, string? ids, string? order, string? title,
            bool noWard = true, bool cover = true, int font = 18, bool print = true) =>
        {
            var families = await AthmasthithiBook.LoadAsync(db, wardIds, status, ids, noWard);
            families = order switch
            {
                "name" => families.OrderBy(f => f.Name, StringComparer.CurrentCultureIgnoreCase).ToList(),
                "number" => families.OrderBy(f => f.FamilyNo ?? int.MaxValue).ToList(),
                _ => families,
            };
            var settings = await db.Settings.AsNoTracking().FirstOrDefaultAsync();
            var pdf = AthmasthithiBook.Pdf(families, settings, string.IsNullOrWhiteSpace(title) ? "Athmasthithi Book" : title.Trim(), cover, Math.Clamp(font, 12, 24), print);
            return print ? Results.File(pdf, "application/pdf", $"Athmasthithi-book-{DateTime.Now:yyyy-MM-dd}.pdf") : Results.File(pdf, "application/pdf");
        });

        // Family booklets (to give to each family): the Aalmasthithi certificate's details, A5 pages in folding order on
        // A4 landscape sheets, one booklet per family. Same family choice as the book.
        app.MapGet("/api/reports/family-booklets.pdf", async (ParishDbContext db, string? wardIds, string? status, string? ids,
            bool noWard = true, int font = 16, bool print = true, bool hideEmpty = false) =>
        {
            var pdf = await FamilyBooklet.PdfAsync(db, wardIds, status, ids, noWard, Math.Clamp(font, 12, 24), print, hideEmpty);
            return print ? Results.File(pdf, "application/pdf", $"Family-Register-{DateTime.Now:yyyy-MM-dd}.pdf") : Results.File(pdf, "application/pdf");
        });
    }
}

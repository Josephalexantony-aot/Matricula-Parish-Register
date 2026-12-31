using Microsoft.EntityFrameworkCore;
using MigraDoc.DocumentObjectModel;
using MigraDoc.DocumentObjectModel.Tables;
using MigraDoc.Rendering;
using PdfSharp.Fonts;
using Cdms.Api.Data;

namespace Cdms.Api;

/// <summary>
/// The Athmasthithi book (the old system's "Athmasthithi Report"): each family's register details and its members'
/// dates. Loaded once for the screen (JSON) and for the PDF, which — as in the old system — is a file that opens in the
/// PDF program (Adobe Acrobat Reader), whose Print → Booklet folds it into a book.
/// </summary>
public static class AthmasthithiBook
{
    public sealed record Member(string Name, string? BaptismalName, string? FamilyPosition, bool IsFamilyHead,
        DateOnly? DateOfBirth, DateOnly? BaptismDate, DateOnly? ConfirmationDate, DateOnly? HolyCommunionDate,
        DateOnly? MarriageDate, DateOnly? OrdinationDate, string? Notes);
    public sealed record Family(Guid Id, int? FamilyNo, string Name, int? RegisterBookNo, int? RegisterPageNo, string? HouseNo,
        string? Phone, string? Address, string? HeadPerson, int? WardNo, string? WardName, List<Member> Members);

    private static List<Guid> Ids(string? csv) => (csv ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        .Select(x => Guid.TryParse(x, out var g) ? g : (Guid?)null).OfType<Guid>().ToList();

    /// <summary>
    /// The chosen families (by ward, ward + family number, name), each with its members: current members of current
    /// families (as in the old system); for a family that is not current, its members who are not deceased.
    /// </summary>
    public static async Task<List<Family>> LoadAsync(ParishDbContext db, string? wardIds, string? status, string? ids, bool noWard)
    {
        var query = db.Families.AsNoTracking();
        var picked = Ids(ids);
        if (picked.Count > 0) query = query.Where(f => picked.Contains(f.Id));
        else
        {
            var st = string.IsNullOrWhiteSpace(status) ? FamilyStatus.Active : status;
            if (!st.Equals("all", StringComparison.OrdinalIgnoreCase)) query = query.Where(f => f.Status == st);
            var wards = Ids(wardIds);
            if (wards.Count > 0)
                query = noWard ? query.Where(f => f.WardId == null || wards.Contains(f.WardId.Value)) : query.Where(f => f.WardId != null && wards.Contains(f.WardId.Value));
        }
        var families = await query.Select(f => new
        {
            f.Id, f.FamilyNo, f.Name, f.RegisterBookNo, f.RegisterPageNo, f.HouseNo, f.Phone, f.Address, f.HeadPerson, f.Status,
            WardNo = f.Ward == null ? (int?)null : f.Ward.WardNo, WardName = f.Ward == null ? null : f.Ward.Name,
        }).ToListAsync();
        var famIds = families.Select(f => f.Id).ToList();
        var current = families.Where(f => f.Status == FamilyStatus.Active).Select(f => f.Id).ToHashSet();
        var people = await db.Parishioners.AsNoTracking()
            .Where(p => p.FamilyId != null && famIds.Contains(p.FamilyId.Value) && p.Status != PersonStatus.MarriedOut)
            .Select(p => new
            {
                FamilyId = p.FamilyId!.Value, p.Status, p.SortOrder,
                M = new Member(p.Name, p.BaptismalName, p.FamilyPosition, p.IsFamilyHead, p.DateOfBirth, p.BaptismDate, p.ConfirmationDate,
                    p.HolyCommunionDate, p.MarriageDate, p.OrdinationDate, p.Notes),
            }).ToListAsync();
        var byFamily = people
            .Where(p => current.Contains(p.FamilyId) ? p.Status == PersonStatus.Active : p.Status != PersonStatus.Deceased)
            .GroupBy(p => p.FamilyId)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(p => p.M.IsFamilyHead).ThenBy(p => p.SortOrder).ThenBy(p => p.M.DateOfBirth).Select(p => p.M).ToList());
        return families
            .OrderBy(f => f.WardNo ?? int.MaxValue).ThenBy(f => f.FamilyNo ?? int.MaxValue).ThenBy(f => f.Name, StringComparer.CurrentCultureIgnoreCase)
            .Select(f => new Family(f.Id, f.FamilyNo, f.Name, f.RegisterBookNo, f.RegisterPageNo, f.HouseNo, f.Phone, f.Address, f.HeadPerson,
                f.WardNo, f.WardName, byFamily.GetValueOrDefault(f.Id) ?? []))
            .ToList();
    }

    // ------------------------------------------------------------------------------------------------------ the PDF

    internal static readonly Color Ink = new(26, 26, 26), Muted = new(102, 102, 102), Rule = new(201, 204, 211);
    internal const string Sans = "Segoe UI", Serif = "Georgia";
    internal static string D(DateOnly? d) => d is { Year: >= 1800 } x ? x.ToString("dd-MM-yyyy") : "—";
    private static bool _fonts;
    internal static void UseWindowsFonts() { if (!_fonts) { GlobalFontSettings.FontResolver ??= new WindowsFonts(); _fonts = true; } }

    /// <summary>"Print when opened": Adobe Reader shows its Print window as soon as the file opens.</summary>
    internal static byte[] Save(PdfSharp.Pdf.PdfDocument pdf, bool printOnOpen)
    {
        if (printOnOpen)
        {
            var action = new PdfSharp.Pdf.PdfDictionary(pdf);
            action.Elements["/S"] = new PdfSharp.Pdf.PdfName("/Named");
            action.Elements["/N"] = new PdfSharp.Pdf.PdfName("/Print");
            pdf.Internals.AddObject(action);
            pdf.Internals.Catalog.Elements.SetReference("/OpenAction", action);
        }
        using var ms = new MemoryStream();
        pdf.Save(ms, false);
        return ms.ToArray();
    }

    internal static Document NewDocument(string title, double pt)
    {
        UseWindowsFonts();
        var doc = new Document();
        doc.Info.Title = title;
        var normal = doc.Styles[StyleNames.Normal]!;
        normal.Font.Name = Sans; normal.Font.Size = pt; normal.Font.Color = Ink;
        normal.ParagraphFormat.LineSpacingRule = LineSpacingRule.Multiple; normal.ParagraphFormat.LineSpacing = 1.1;
        return doc;
    }

    /// <summary>
    /// The parish's Athmasthithi book: A4 landscape, an optional cover, then one family per page — its details at the top and
    /// all its members as rows below (the text of a large family is made smaller so that it stays on its one page). Family
    /// pages are numbered from 1, so 500 families make a 501-page book with the cover.
    /// </summary>
    public static byte[] Pdf(List<Family> families, ParishSettings? parish, string title, bool cover, int fontPx, bool printOnOpen = true)
    {
        double pt = fontPx * 0.75;
        var doc = NewDocument(title, pt);
        void Setup(Section s)
        {
            var ps = s.PageSetup;
            ps.PageFormat = PageFormat.A4; ps.Orientation = Orientation.Landscape;
            ps.TopMargin = Unit.FromMillimeter(13); ps.BottomMargin = Unit.FromMillimeter(14);
            ps.LeftMargin = ps.RightMargin = Unit.FromMillimeter(14);
            ps.FooterDistance = Unit.FromMillimeter(7);
        }
        if (cover)
        {
            var cs = doc.AddSection(); Setup(cs);
            Cover(cs, parish, title, families, pt, landscape: true);
        }
        var sec = doc.AddSection(); Setup(sec);
        sec.PageSetup.StartingNumber = 1;
        var foot = sec.Footers.Primary.AddParagraph();
        foot.Format.Font.Size = pt * 0.72; foot.Format.Font.Color = Muted;
        foot.Format.TabStops.AddTabStop(Unit.FromMillimeter(269), TabAlignment.Right);
        var name = parish is null ? "" : (parish.ChurchName ?? parish.ParishName ?? "");
        foot.AddText($"{title}{(name == "" ? "" : $" · {name}")}"); foot.AddTab(); foot.AddText("Page "); foot.AddPageField();
        for (var i = 0; i < families.Count; i++)
        {
            if (i > 0) sec.AddPageBreak();
            RegisterPage(sec, families[i], pt);
        }
        if (families.Count == 0) sec.AddParagraph("No families chosen.");
        var r = new PdfDocumentRenderer { Document = doc };
        r.RenderDocument();
        return Save(r.PdfDocument, printOnOpen);
    }

    internal static void Cover(Section sec, ParishSettings? parish, string title, List<Family> families, double pt, bool landscape)
    {
        var name = parish is null ? "" : (parish.ChurchName ?? parish.ParishName ?? "");
        // push the title down (space before the first line of a page is ignored, so a tall empty line)
        var spacer = sec.AddParagraph("\u00A0"); spacer.Format.LineSpacingRule = LineSpacingRule.Exactly; spacer.Format.LineSpacing = Unit.FromMillimeter(landscape ? 45 : 75);
        var t = sec.AddParagraph(title);
        t.Format.Alignment = ParagraphAlignment.Center; t.Format.Font.Name = Serif; t.Format.Font.Size = pt * 2.1; t.Format.Font.Bold = true;
        var rule = sec.AddParagraph(); rule.Format.Alignment = ParagraphAlignment.Center; rule.Format.SpaceBefore = 6; rule.Format.SpaceAfter = 10;
        rule.AddFormattedText("————", new Font(Serif, pt));
        if (name != "")
        {
            var n = sec.AddParagraph($"{name}{(string.IsNullOrWhiteSpace(parish?.Place) ? "" : $", {parish!.Place}")}");
            n.Format.Alignment = ParagraphAlignment.Center; n.Format.Font.Name = Serif; n.Format.Font.Size = pt * 1.3;
        }
        if (!string.IsNullOrWhiteSpace(parish?.Diocese))
        {
            var d = sec.AddParagraph(parish!.Diocese!.Contains("diocese", StringComparison.OrdinalIgnoreCase) ? parish.Diocese : $"Diocese of {parish.Diocese}");
            d.Format.Alignment = ParagraphAlignment.Center; d.Format.Font.Color = Muted; d.Format.SpaceBefore = 3;
        }
        var wards = families.Select(f => f.WardNo).Distinct().ToList();
        var scope = sec.AddParagraph($"{(wards.Count <= 6 ? $"Ward{(wards.Count == 1 ? "" : "s")} {string.Join(", ", wards.Select(w => w?.ToString() ?? "—"))} · " : "")}{families.Count} {(families.Count == 1 ? "family" : "families")}");
        scope.Format.Alignment = ParagraphAlignment.Center; scope.Format.Font.Color = Muted; scope.Format.SpaceBefore = Unit.FromMillimeter(20);
        var date = sec.AddParagraph(DateTime.Today.ToString("dd-MM-yyyy"));
        date.Format.Alignment = ParagraphAlignment.Center; date.Format.Font.Color = Muted;
    }

    private static Paragraph Label(Cell c, string text, double pt)
    {
        var p = c.AddParagraph(text.ToUpperInvariant());
        p.Format.Font.Size = pt * 0.68; p.Format.Font.Color = Muted;
        return p;
    }

    // member columns of the landscape page (mm): No., name, position, six dates, notes (the rest of the 269 mm width)
    private const double NoMm = 8, NameMm = 60, PosMm = 27, NotesMinMm = 24;
    private static readonly string[] DateHeads = ["Birth", "Baptism", "Confirmation", "H. Communion", "Marriage", "Ordination / prof."];
    /// <summary>A date column wide enough for "08-10-1946" on one line at this size (plus the cell padding).</summary>
    private static double DateMm(double size) => 5.4 * size * 0.3528 + 3;

    /// <summary>
    /// The size for a family's members table: the chosen size, made smaller where needed so that the six date columns hold
    /// a date on one line and the whole family stays on its one landscape page.
    /// </summary>
    private static double FitSize(Family f, double pt)
    {
        const double availMm = 210 - 13 - 14 - 8;   // page height less margins and the footer
        for (var size = pt; size > 6.5; size -= 0.25)
        {
            var notesMm = 269 - NoMm - NameMm - PosMm - 6 * DateMm(size);
            if (notesMm < NotesMinMm) continue;    // the dates do not fit across the page at this size
            double lineMm = size * 0.3528 * 1.25, charMm = size * 0.3528 * 0.5;
            double lines(string? text, double colMm) => Math.Max(1, Math.Ceiling(((text?.Length ?? 0) * charMm) / Math.Max(1, colMm - 3)));
            var header = lineMm * (2.0 + 1.0 + 3 * 1.9) + 10;         // name, ward, three rows of details, spacing
            var rows = lineMm * 1.6 + f.Members.Sum(m => Math.Max(Math.Max(lines(m.Name + " (" + m.BaptismalName + ")", NameMm),
                lines(m.IsFamilyHead ? "Family head" : m.FamilyPosition, PosMm)), lines(m.Notes, notesMm)) * lineMm + 2.4);
            if (header + rows <= availMm) return size;
        }
        return 6.5;
    }

    private static void RegisterPage(Section sec, Family f, double basePt)
    {
        var pt = FitSize(f, basePt);
        var headPt = Math.Max(pt, Math.Min(basePt, pt * 1.25));   // the heading keeps (close to) the chosen size
        var dateMm = DateMm(pt);
        var notesMm = 269 - NoMm - NameMm - PosMm - 6 * dateMm;

        // heading: the family's name on the left, its details on the right
        var t = sec.AddTable();
        t.Borders.Visible = false;
        t.AddColumn(Unit.FromMillimeter(95)); t.AddColumn(Unit.FromMillimeter(58)); t.AddColumn(Unit.FromMillimeter(58)); t.AddColumn(Unit.FromMillimeter(58));
        var r1 = t.AddRow(); var r2 = t.AddRow(); var r3 = t.AddRow();
        r1.Cells[0].MergeDown = 2;
        if (f.WardName is not null)
        {
            var w = r1.Cells[0].AddParagraph($"WARD {f.WardNo} · {f.WardName.ToUpperInvariant()}");
            w.Format.Font.Size = headPt * 0.72; w.Format.Font.Color = Muted;
        }
        var nm = r1.Cells[0].AddParagraph(f.Name);
        nm.Format.Font.Name = Serif; nm.Format.Font.Size = headPt * 1.7; nm.Format.Font.Bold = true;
        void Pair(Cell c, string label, string value) { Label(c, label, headPt); var v = c.AddParagraph(value); v.Format.Font.Bold = true; v.Format.Font.Size = headPt; v.Format.SpaceAfter = 2; }
        Pair(r1.Cells[1], "Athmasthithi No.", f.FamilyNo?.ToString() ?? "—");
        Pair(r1.Cells[2], "Book / Page", f.RegisterBookNo is null && f.RegisterPageNo is null ? "—" : $"{f.RegisterBookNo?.ToString() ?? "—"} / {f.RegisterPageNo?.ToString() ?? "—"}");
        Pair(r1.Cells[3], "Ward / House No.", $"{f.WardNo?.ToString() ?? "—"} / {(string.IsNullOrWhiteSpace(f.HouseNo) ? "—" : f.HouseNo)}");
        r2.Cells[1].MergeRight = 1;
        Pair(r2.Cells[1], "Head of family", string.IsNullOrWhiteSpace(f.HeadPerson) ? "—" : f.HeadPerson!);
        Pair(r2.Cells[3], "Phone / Mobile", string.IsNullOrWhiteSpace(f.Phone) ? "—" : f.Phone!);
        r3.Cells[1].MergeRight = 2;
        Label(r3.Cells[1], "Address · P.O. · PIN", headPt);
        var addr = r3.Cells[1].AddParagraph(string.IsNullOrWhiteSpace(f.Address) ? "—" : f.Address!.Replace("\r", "").Replace("\n", ", ")); addr.Format.Font.Size = headPt;
        r3.Borders.Bottom.Visible = true; r3.Borders.Bottom.Width = 1.2; r3.Borders.Bottom.Color = Ink; r3.BottomPadding = 4;

        // members: one row each, light rules between rows, no vertical lines
        var m = sec.AddTable();
        m.Borders.Visible = false;
        m.TopPadding = 2; m.BottomPadding = 2;
        var heads = new List<(string Head, double Mm)> { ("No.", NoMm), ("Name (baptismal name)", NameMm), ("Position", PosMm) };
        heads.AddRange(DateHeads.Select(d => (d, dateMm)));
        heads.Add(("Notes", notesMm));
        foreach (var (_, mm) in heads) m.AddColumn(Unit.FromMillimeter(mm));
        var head = m.AddRow(); head.HeadingFormat = true; head.TopPadding = 6;
        for (var c = 0; c < heads.Count; c++)
        {
            var p = head.Cells[c].AddParagraph(heads[c].Head.ToUpperInvariant());
            p.Format.Font.Size = pt * 0.62; p.Format.Font.Bold = true; p.Format.Font.Color = Muted;
        }
        head.Borders.Bottom.Visible = true; head.Borders.Bottom.Width = 0.8; head.Borders.Bottom.Color = Ink;
        for (var i = 0; i < f.Members.Count; i++)
        {
            var x = f.Members[i];
            var row = m.AddRow();
            row.Borders.Bottom.Visible = true; row.Borders.Bottom.Width = 0.5; row.Borders.Bottom.Color = Rule;
            var no = row.Cells[0].AddParagraph($"{i + 1}."); no.Format.Font.Color = Muted; no.Format.Font.Size = pt;
            var n = row.Cells[1].AddParagraph(); n.Format.Font.Size = pt;
            n.AddFormattedText(x.Name, TextFormat.Bold);
            if (!string.IsNullOrWhiteSpace(x.BaptismalName) && x.BaptismalName != x.Name) n.AddFormattedText($" ({x.BaptismalName})", TextFormat.Italic);
            void Cell(int c, string text, bool muted = false) { var p = row.Cells[c].AddParagraph(text); p.Format.Font.Size = pt * (muted ? 0.9 : 1); if (muted) p.Format.Font.Color = Muted; }
            Cell(2, x.IsFamilyHead ? "Family head" : x.FamilyPosition ?? "", true);
            Cell(3, D(x.DateOfBirth)); Cell(4, D(x.BaptismDate)); Cell(5, D(x.ConfirmationDate));
            Cell(6, D(x.HolyCommunionDate)); Cell(7, D(x.MarriageDate)); Cell(8, D(x.OrdinationDate));
            Cell(9, x.Notes ?? "", true);
        }
        if (f.Members.Count == 0)
        {
            var row = m.AddRow(); row.Cells[0].MergeRight = heads.Count - 1;
            var p = row.Cells[0].AddParagraph("No members recorded."); p.Format.Font.Italic = true; p.Format.Font.Color = Muted;
        }
    }

    /// <summary>Segoe UI and Georgia (with bold / italic) straight from the Windows fonts folder; anything else falls back to Arial.</summary>
    private sealed class WindowsFonts : IFontResolver
    {
        private static readonly string Dir = Environment.GetFolderPath(Environment.SpecialFolder.Fonts);
        private static readonly Dictionary<string, string[]> Files = new(StringComparer.OrdinalIgnoreCase)
        {
            // regular, bold, italic, bold italic
            ["Segoe UI"] = ["segoeui.ttf", "segoeuib.ttf", "segoeuii.ttf", "segoeuiz.ttf"],
            ["Georgia"] = ["georgia.ttf", "georgiab.ttf", "georgiai.ttf", "georgiaz.ttf"],
            ["Arial"] = ["arial.ttf", "arialbd.ttf", "ariali.ttf", "arialbi.ttf"],
        };
        public FontResolverInfo? ResolveTypeface(string familyName, bool bold, bool italic)
        {
            var family = Files.ContainsKey(familyName) ? familyName : "Arial";
            var i = (bold ? 1 : 0) + (italic ? 2 : 0);
            var file = Files[family][i];
            if (!File.Exists(Path.Combine(Dir, file))) file = Files[family][0];
            return new FontResolverInfo(file);
        }
        public byte[]? GetFont(string faceName) => File.ReadAllBytes(Path.Combine(Dir, faceName));
    }
}

using Microsoft.EntityFrameworkCore;
using MigraDoc.DocumentObjectModel;
using MigraDoc.DocumentObjectModel.Tables;
using MigraDoc.Rendering;
using PdfSharp.Drawing;
using PdfSharp.Pdf;
using PdfSharp.Pdf.IO;
using Cdms.Api.Data;
using static Cdms.Api.AthmasthithiBook;

namespace Cdms.Api;

/// <summary>
/// The family booklet, to give to each family: everything on the family's Aalmasthithi certificate — the family's details,
/// then each member with their details and their Baptism, Confirmation, Holy Communion and Marriage records — on A5 pages,
/// arranged on A4 landscape sheets in folding order (each family's booklet on its own sheets), to print on both sides
/// (flip on the short edge) and fold in the middle.
/// </summary>
public static class FamilyBooklet
{
    private sealed record Person(Guid Id, string Name, string? BaptismalName, string? FamilyPosition, bool IsFamilyHead, string? Mobile, string? Phone,
        string? Email, string? PiousAssociations, string? ReligiousStudy, string? Education, string? BloodGroup, string? Occupation, DateOnly? ConfirmationDate);
    private sealed record Fam(Guid Id, int? FamilyNo, string Name, int? RegisterBookNo, int? RegisterPageNo, int? WardNo, string? WardName, string? HouseNo,
        string? HeadPerson, string? HeadSpouseDetails, string? Address, string? Phone, string? Notes, List<Person> Members);

    public static async Task<byte[]> PdfAsync(ParishDbContext db, string? wardIds, string? status, string? ids, bool noWard, int fontPx, bool printOnOpen, bool hideEmpty = false)
    {
        // the same families as the Athmasthithi book (wards, status, particular families), with what the certificate prints
        var chosen = await LoadAsync(db, wardIds, status, ids, noWard);
        var famIds = chosen.Select(f => f.Id).ToList();
        var extra = await db.Families.AsNoTracking().Where(f => famIds.Contains(f.Id))
            .Select(f => new { f.Id, f.HeadSpouseDetails, f.Notes }).ToDictionaryAsync(f => f.Id);
        var current = (await db.Families.AsNoTracking().Where(f => famIds.Contains(f.Id) && f.Status == FamilyStatus.Active).Select(f => f.Id).ToListAsync()).ToHashSet();
        var people = await db.Parishioners.AsNoTracking()
            .Where(p => p.FamilyId != null && famIds.Contains(p.FamilyId.Value) && p.Status != PersonStatus.MarriedOut)
            .Select(p => new
            {
                FamilyId = p.FamilyId!.Value, p.Status, p.SortOrder, p.DateOfBirth,
                P = new Person(p.Id, p.Name, p.BaptismalName, p.FamilyPosition, p.IsFamilyHead, p.Mobile, p.Phone, p.Email, p.PiousAssociations,
                    p.ReligiousStudy, p.Education, p.BloodGroup, p.Occupation, p.ConfirmationDate),
            }).ToListAsync();
        var byFamily = people.Where(p => current.Contains(p.FamilyId) ? p.Status == PersonStatus.Active : p.Status != PersonStatus.Deceased)
            .GroupBy(p => p.FamilyId)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(p => p.P.IsFamilyHead).ThenBy(p => p.SortOrder).ThenBy(p => p.DateOfBirth).Select(p => p.P).ToList());
        var memberIds = byFamily.Values.SelectMany(l => l).Select(p => p.Id).ToList();
        var baptisms = (await db.BaptismRecords.AsNoTracking().Where(b => b.ParishionerId != null && memberIds.Contains(b.ParishionerId.Value)).ToListAsync())
            .ToLookup(b => b.ParishionerId!.Value);
        var confirmations = (await db.Set<ConfirmationRecord>().AsNoTracking().Where(b => b.ParishionerId != null && memberIds.Contains(b.ParishionerId.Value)).ToListAsync())
            .ToLookup(b => b.ParishionerId!.Value);
        var communions = (await db.Set<HolyCommunionRecord>().AsNoTracking().Where(b => b.ParishionerId != null && memberIds.Contains(b.ParishionerId.Value)).ToListAsync())
            .ToLookup(b => b.ParishionerId!.Value);
        var marriages = await db.Set<MarriageRecord>().AsNoTracking()
            .Where(b => (b.GroomParishionerId != null && memberIds.Contains(b.GroomParishionerId.Value)) || (b.BrideParishionerId != null && memberIds.Contains(b.BrideParishionerId.Value)))
            .ToListAsync();
        var parish = await db.Settings.AsNoTracking().FirstOrDefaultAsync();

        double pt = fontPx * 0.75;
        var output = new PdfDocument();
        output.Info.Title = "Family booklets";
        _hideEmpty = hideEmpty;   // lines without a value: left out, or printed with "—" (the rendering below runs on this thread)
        try
        {
        foreach (var c in chosen)
        {
            var f = new Fam(c.Id, c.FamilyNo, c.Name, c.RegisterBookNo, c.RegisterPageNo, c.WardNo, c.WardName, c.HouseNo, c.HeadPerson,
                extra.GetValueOrDefault(c.Id)?.HeadSpouseDetails, c.Address, c.Phone, extra.GetValueOrDefault(c.Id)?.Notes, byFamily.GetValueOrDefault(c.Id) ?? []);
            var a5 = Render(f, parish, pt, baptisms, confirmations, communions, marriages);
            Impose(output, a5);
        }
        }
        finally { _hideEmpty = false; }
        if (output.PageCount == 0) output.AddPage();
        return Save(output, printOnOpen);
    }

    // ------------------------------------------------------------------------------------------------ one booklet (A5)

    private static byte[] Render(Fam f, ParishSettings? parish, double pt, ILookup<Guid, BaptismRecord> baptisms, ILookup<Guid, ConfirmationRecord> confirmations,
        ILookup<Guid, HolyCommunionRecord> communions, List<MarriageRecord> marriages)
    {
        var doc = NewDocument($"Family Register — {f.Name}", pt);
        var sec = doc.AddSection();
        var ps = sec.PageSetup;
        ps.PageWidth = Unit.FromMillimeter(148); ps.PageHeight = Unit.FromMillimeter(210);
        ps.TopMargin = Unit.FromMillimeter(12); ps.BottomMargin = Unit.FromMillimeter(13);
        ps.LeftMargin = ps.RightMargin = Unit.FromMillimeter(12);
        ps.FooterDistance = Unit.FromMillimeter(6);
        ps.DifferentFirstPageHeaderFooter = true;           // no page number on the cover
        var foot = sec.Footers.Primary.AddParagraph();
        foot.Format.Alignment = ParagraphAlignment.Center; foot.Format.Font.Size = pt * 0.72; foot.Format.Font.Color = Muted;
        foot.AddText("— "); foot.AddPageField(); foot.AddText(" —");
        var width = Unit.FromMillimeter(124);
        var church = parish is null ? "" : (parish.ChurchName ?? parish.ParishName ?? "");

        // ---- cover
        var sp = sec.AddParagraph("\u00A0"); sp.Format.LineSpacingRule = LineSpacingRule.Exactly; sp.Format.LineSpacing = Unit.FromMillimeter(40);
        Center(sec, "FAMILY REGISTER", pt * 0.8, color: Muted, spacing: 4);
        Center(sec, f.Name, pt * 2, serif: true, bold: true);
        // the head of the family, under the family name
        if (!string.IsNullOrWhiteSpace(f.HeadPerson))
        {
            var cap = Center(sec, "HEAD OF THE FAMILY", pt * 0.62, color: Muted); cap.Format.SpaceBefore = 6;
            Center(sec, f.HeadPerson!, pt * 1.3, serif: true);
        }
        var rule = Center(sec, "————", pt); rule.Format.SpaceBefore = 4; rule.Format.SpaceAfter = 8;
        if (f.WardName is not null) Center(sec, $"Ward {f.WardNo} · {f.WardName}", pt);
        if (f.FamilyNo is not null) Center(sec, $"Athmasthithi No. {f.FamilyNo}", pt, color: Muted);
        var low = sec.AddParagraph("\u00A0"); low.Format.LineSpacingRule = LineSpacingRule.Exactly; low.Format.LineSpacing = Unit.FromMillimeter(45);
        if (church != "") Center(sec, $"{church}{(string.IsNullOrWhiteSpace(parish?.Place) ? "" : $", {parish!.Place}")}", pt * 1.1, serif: true);
        if (!string.IsNullOrWhiteSpace(parish?.Diocese))
            Center(sec, parish!.Diocese!.Contains("diocese", StringComparison.OrdinalIgnoreCase) ? parish.Diocese : $"Diocese of {parish.Diocese}", pt * 0.85, color: Muted);

        // ---- the family
        sec.AddPageBreak();
        Heading(sec, "Family", pt);
        var ft = Pairs(sec, width, pt);
        Pair(ft, "Aalmasthithi No.", f.FamilyNo?.ToString(), pt);
        Pair(ft, "Book / Page", f.RegisterBookNo is null && f.RegisterPageNo is null ? null : $"{f.RegisterBookNo?.ToString() ?? "—"} / {f.RegisterPageNo?.ToString() ?? "—"}", pt);
        Pair(ft, "Ward / House No.", f.WardNo is null && string.IsNullOrWhiteSpace(f.HouseNo) ? null : $"{(f.WardNo is null ? "—" : $"{f.WardNo}. {f.WardName}")} / {(string.IsNullOrWhiteSpace(f.HouseNo) ? "—" : f.HouseNo)}", pt);
        Pair(ft, "Family name", f.Name, pt);
        Pair(ft, "Head of family", f.HeadPerson, pt);
        Pair(ft, "Address", f.Address, pt);
        Pair(ft, "Phone", f.Phone, pt);
        if (!string.IsNullOrWhiteSpace(f.Notes)) Pair(ft, "Notes", f.Notes, pt);

        // ---- each member
        for (var i = 0; i < f.Members.Count; i++)
        {
            var m = f.Members[i];
            var h = sec.AddParagraph();
            h.Format.SpaceBefore = 12; h.Format.KeepWithNext = true;
            h.Format.Borders.Bottom.Width = 1; h.Format.Borders.Bottom.Color = Ink; h.Format.Borders.DistanceFromBottom = 2;
            h.AddFormattedText($"{i + 1}. ", new Font(Serif, pt * 1.25) { Color = Muted, Bold = true });
            h.AddFormattedText(m.Name, new Font(Serif, pt * 1.25) { Bold = true });
            if (!string.IsNullOrWhiteSpace(m.BaptismalName) && m.BaptismalName != m.Name) h.AddFormattedText($" ({m.BaptismalName})", new Font(Serif, pt * 1.1) { Italic = true });
            var mt = Pairs(sec, width, pt);
            Pair(mt, "Family position", m.IsFamilyHead ? "Family head" : m.FamilyPosition, pt);
            Pair(mt, "Phone · e-mail", string.Join(", ", new[] { m.Mobile, m.Phone, m.Email }.Where(x => !string.IsNullOrWhiteSpace(x))), pt, skipEmpty: true);
            Pair(mt, "Pious association", m.PiousAssociations, pt, skipEmpty: true);
            Pair(mt, "Religious study", m.ReligiousStudy, pt, skipEmpty: true);
            Pair(mt, "Education", m.Education, pt, skipEmpty: true);
            Pair(mt, "Blood group", m.BloodGroup, pt, skipEmpty: true);
            Pair(mt, "Occupation", m.Occupation, pt, skipEmpty: true);
            if (mt.Rows.Count == 0 && sec.Elements.Count > 0 && sec.Elements[sec.Elements.Count - 1] == mt) sec.Elements.RemoveObjectAt(sec.Elements.Count - 1);

            foreach (var b in baptisms[m.Id])
            {
                Sub(sec, "Baptism", pt);
                var t = Pairs(sec, width, pt);
                Pair(t, "Registration No.", b.RegistrationNo, pt); Pair(t, "Baptismal name", b.BaptismName, pt); Pair(t, "Civil name", b.PetName, pt);
                Pair(t, "Male / female", b.Gender == "M" ? "Male" : b.Gender == "F" ? "Female" : null, pt);
                Pair(t, "Father", b.FatherName, pt); Pair(t, "Mother", b.MotherName, pt);
                Pair(t, "Parish", b.Parish, pt); Pair(t, "Diocese", b.Diocese, pt);
                Pair(t, "Place of birth", b.PlaceOfBirth, pt); Pair(t, "Date of birth", D(b.DateOfBirth), pt);
                Pair(t, "Place of baptism", b.BaptisedAt, pt); Pair(t, "Date of baptism", D(b.DateOfBaptism), pt);
                Pair(t, "Godfather", b.Godfather, pt); Pair(t, "Godmother", b.Godmother, pt); Pair(t, "Baptised by", b.BaptisedBy, pt);
                DropIfEmpty(sec, t);
            }
            foreach (var c in confirmations[m.Id])
            {
                Sub(sec, "Confirmation", pt);
                var t = Pairs(sec, width, pt);
                Pair(t, "Registration No.", c.RegistrationNo, pt); Pair(t, "Date", D(c.DateOfConfirmation), pt);
                Pair(t, "Place", c.PlaceOfConfirmation, pt); Pair(t, "Minister", c.Minister, pt);
                if (!string.IsNullOrWhiteSpace(c.Godfather) || !string.IsNullOrWhiteSpace(c.Godmother)) { Pair(t, "Godfather", c.Godfather, pt); Pair(t, "Godmother", c.Godmother, pt); }
                else Pair(t, "Godfather / godmother", c.Godparent, pt);
                DropIfEmpty(sec, t);
            }
            foreach (var c in communions[m.Id])
            {
                Sub(sec, "First Holy Communion", pt);
                var t = Pairs(sec, width, pt);
                Pair(t, "Registration No.", c.RegistrationNo, pt); Pair(t, "Date", D(c.DateOfCommunion), pt);
                Pair(t, "Place", c.PlaceOfCommunion, pt); Pair(t, "Minister", c.Minister, pt);
                DropIfEmpty(sec, t);
            }
            foreach (var r in marriages.Where(x => x.GroomParishionerId == m.Id || x.BrideParishionerId == m.Id))
            {
                var groom = r.GroomParishionerId == m.Id;
                Sub(sec, "Marriage", pt);
                var t = Pairs(sec, width, pt);
                Pair(t, "Registration No.", r.RegistrationNo, pt);
                Pair(t, "Date of marriage", D(r.DateOfMarriage), pt); Pair(t, "Place", r.PlaceOfMarriage, pt); Pair(t, "Minister", r.BlessedBy, pt);
                Pair(t, "Spouse", groom ? (r.BrideCivilName ?? r.BrideBaptismName) : (r.GroomCivilName ?? r.GroomBaptismName), pt);
                Pair(t, "Spouse's house", groom ? r.BrideHouseName : r.GroomHouseName, pt);
                Pair(t, "Spouse's father", groom ? r.BrideFatherName : r.GroomFatherName, pt);
                Pair(t, "Spouse's mother", groom ? r.BrideMotherName : r.GroomMotherName, pt);
                Pair(t, "Spouse's parish", groom ? r.BrideParish : r.GroomParish, pt);
                Pair(t, "Spouse's diocese", groom ? r.BrideDiocese : r.GroomDiocese, pt);
                Pair(t, "Witnesses", string.Join(", ", new[] { r.Witness1, r.Witness2 }.Where(x => !string.IsNullOrWhiteSpace(x))), pt);
                DropIfEmpty(sec, t);
            }
        }
        if (f.Members.Count == 0) { var e = sec.AddParagraph("No members recorded."); e.Format.Font.Italic = true; e.Format.Font.Color = Muted; e.Format.SpaceBefore = 10; }

        // ---- close: from the parish register, date and signature
        var close = sec.AddParagraph($"Copied from the parish register on {DateTime.Today:dd-MM-yyyy}.");
        close.Format.SpaceBefore = 16; close.Format.Font.Size = pt * 0.85; close.Format.Font.Color = Muted; close.Format.KeepWithNext = true;
        var sign = sec.AddParagraph(); sign.Format.SpaceBefore = 26; sign.Format.Alignment = ParagraphAlignment.Right; sign.Format.KeepWithNext = true;
        sign.AddText(string.IsNullOrWhiteSpace(parish?.VicarName) ? "" : parish!.VicarName!);
        var vic = sec.AddParagraph("Vicar"); vic.Format.Alignment = ParagraphAlignment.Right; vic.Format.Font.Color = Muted;

        var r2 = new PdfDocumentRenderer { Document = doc };
        r2.RenderDocument();
        using var ms = new MemoryStream();
        r2.PdfDocument.Save(ms, false);
        return ms.ToArray();
    }

    private static Paragraph Center(Section s, string text, double size, bool serif = false, bool bold = false, Color? color = null, double spacing = 0)
    {
        var p = s.AddParagraph(text);
        p.Format.Alignment = ParagraphAlignment.Center; p.Format.Font.Size = size; p.Format.Font.Bold = bold;
        if (serif) p.Format.Font.Name = Serif;
        if (color is { } c) p.Format.Font.Color = c;
        if (spacing > 0) p.Format.SpaceAfter = spacing;
        return p;
    }
    private static void Heading(Section s, string text, double pt)
    {
        var p = s.AddParagraph(text);
        p.Format.Font.Name = Serif; p.Format.Font.Size = pt * 1.4; p.Format.Font.Bold = true; p.Format.SpaceAfter = 4; p.Format.KeepWithNext = true;
        p.Format.Borders.Bottom.Width = 1; p.Format.Borders.Bottom.Color = Ink; p.Format.Borders.DistanceFromBottom = 2;
    }
    /// <summary>
    /// With "leave out empty lines": a section whose lines were all empty (e.g. a First Holy Communion entry with nothing
    /// filled in) is left out together with its heading.
    /// </summary>
    private static void DropIfEmpty(Section sec, Table t)
    {
        if (t.Rows.Count > 0) return;
        var n = sec.Elements.Count;
        if (n >= 2 && sec.Elements[n - 1] == t && sec.Elements[n - 2] is Paragraph) { sec.Elements.RemoveObjectAt(n - 1); sec.Elements.RemoveObjectAt(n - 2); }
    }
    private static void Sub(Section s, string text, double pt)
    {
        var p = s.AddParagraph(text.ToUpperInvariant());
        p.Format.Font.Size = pt * 0.72; p.Format.Font.Bold = true; p.Format.Font.Color = Muted; p.Format.SpaceBefore = 7; p.Format.SpaceAfter = 1;
        p.Format.KeepWithNext = true;
        p.Format.Borders.Bottom.Width = 0.5; p.Format.Borders.Bottom.Color = Rule; p.Format.Borders.DistanceFromBottom = 1.5;
    }
    /// <summary>A borderless two-column list: label (muted) and value.</summary>
    private static Table Pairs(Section s, Unit width, double pt)
    {
        var t = s.AddTable();
        t.Borders.Visible = false; t.TopPadding = 1; t.BottomPadding = 1;
        t.AddColumn(width * 0.4); t.AddColumn(width * 0.6);
        return t;
    }
    [ThreadStatic] private static bool _hideEmpty;

    private static void Pair(Table t, string label, string? value, double pt, bool skipEmpty = false)
    {
        if ((skipEmpty || _hideEmpty) && (string.IsNullOrWhiteSpace(value) || value == "—")) return;
        var r = t.AddRow();
        var l = r.Cells[0].AddParagraph(label); l.Format.Font.Size = pt * 0.85; l.Format.Font.Color = Muted;
        r.Cells[1].AddParagraph(string.IsNullOrWhiteSpace(value) ? "—" : value!.Replace("\r", "").Replace("\n", ", "));
    }

    // ------------------------------------------------------------------------------------------------ folding order

    /// <summary>
    /// Puts a booklet's A5 pages on A4 landscape sheets in folding order: with n pages (made up to a multiple of 4 with
    /// blanks), sheet i carries pages (n-2i | 2i+1) on the front and (2i+2 | n-2i-1) on the back. Print on both sides,
    /// flipping on the short edge, and fold the sheets in the middle.
    /// </summary>
    private static void Impose(PdfDocument output, byte[] a5)
    {
        using var ms = new MemoryStream(a5);
        var form = XPdfForm.FromStream(ms);
        var count = form.PageCount;
        var n = (count + 3) / 4 * 4;
        double w = XUnit.FromMillimeter(297).Point, h = XUnit.FromMillimeter(210).Point;
        void Side(int left, int right)
        {
            var page = output.AddPage();
            page.Width = XUnit.FromPoint(w); page.Height = XUnit.FromPoint(h);
            using var g = XGraphics.FromPdfPage(page);
            foreach (var (idx, x) in new[] { (left, 0.0), (right, w / 2) })
            {
                if (idx >= count) continue;                       // a blank page to make up the sheet
                form.PageIndex = idx;
                g.DrawImage(form, x, 0, w / 2, h);
            }
        }
        for (var i = 0; i < n / 4; i++)
        {
            Side(n - 1 - 2 * i, 2 * i);
            Side(2 * i + 1, n - 2 - 2 * i);
        }
    }
}

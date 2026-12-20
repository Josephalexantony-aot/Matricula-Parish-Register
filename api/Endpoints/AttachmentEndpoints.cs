using Microsoft.EntityFrameworkCore;
using ParishNext.Api.Data;
using ParishNext.Api.Modules;
using ParishNext.Api.Security;

namespace ParishNext.Api.Endpoints;

/// <summary>Photos and scanned documents attached to any module record.</summary>
public static class AttachmentEndpoints
{
    public const long MaxBytes = 10 * 1024 * 1024;

    /// <summary>Allowed uploads: extension → content type (images, PDF, common office documents). No SVG/HTML (script risk).</summary>
    private static readonly Dictionary<string, string> Allowed = new(StringComparer.OrdinalIgnoreCase)
    {
        [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png", [".gif"] = "image/gif",
        [".webp"] = "image/webp", [".bmp"] = "image/bmp", [".tif"] = "image/tiff", [".tiff"] = "image/tiff",
        [".pdf"] = "application/pdf",
        [".doc"] = "application/msword",
        [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        [".xls"] = "application/vnd.ms-excel",
        [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        [".ppt"] = "application/vnd.ms-powerpoint",
        [".pptx"] = "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        [".odt"] = "application/vnd.oasis.opendocument.text",
        [".ods"] = "application/vnd.oasis.opendocument.spreadsheet",
        [".rtf"] = "application/rtf",
        [".txt"] = "text/plain",
        [".csv"] = "text/csv",
    };

    /// <summary>Shown in the browser rather than downloaded.</summary>
    private static readonly HashSet<string> Inline = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/bmp", "application/pdf"];

    public static string? ContentTypeFor(string fileName) => Allowed.GetValueOrDefault(Path.GetExtension(fileName));

    public static void MapAttachments(this WebApplication app)
    {
        var g = app.MapGroup("/api/attachments");

        g.MapGet("", async (ParishDbContext db, string module, Guid recordId) =>
            await db.Attachments.AsNoTracking()
                .Where(a => a.Module == module && a.RecordId == recordId)
                .OrderBy(a => a.CreatedAt)
                .Select(a => new { a.Id, a.Module, a.RecordId, a.FileName, a.ContentType, a.Size, a.Caption, a.CreatedAt, a.CreatedBy })
                .ToListAsync());

        g.MapGet("/{id:guid}", async (Guid id, ParishDbContext db, HttpContext http, bool download = false) =>
        {
            var a = await db.Attachments.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
            if (a is null) return Results.NotFound();
            http.Response.Headers.XContentTypeOptions = "nosniff";
            if (!download && Inline.Contains(a.ContentType))
            {
                http.Response.Headers.ContentDisposition = new System.Net.Mime.ContentDisposition { Inline = true, FileName = SafeAscii(a.FileName) }.ToString();
                return Results.File(a.Data, a.ContentType);
            }
            return Results.File(a.Data, a.ContentType, a.FileName);
        });

        g.MapPost("", async (HttpRequest req, ParishDbContext db, ModuleRegistry reg, CurrentUser user) =>
        {
            if (!req.HasFormContentType) return Problem("file", "Send the file as multipart form data.");
            var form = await req.ReadFormAsync();
            var module = form["module"].ToString();
            var file = form.Files.GetFile("file") ?? form.Files.FirstOrDefault();
            var caption = form["caption"].ToString().Trim();

            if (!reg.TryGet(module, out var handler)) return Problem("module", "Unknown module.");
            if (!Guid.TryParse(form["recordId"], out var recordId) || await handler.GetAsync(db, recordId) is null)
                return Problem("recordId", "The record does not exist.");
            if (file is null || file.Length == 0) return Problem("file", "Choose a file to upload.");
            if (file.Length > MaxBytes) return Problem("file", "The file is larger than 10 MB. Scan at a lower resolution or split it.");
            var fileName = Path.GetFileName(file.FileName).Trim();
            if (fileName.Length > 200) fileName = fileName[^200..];
            var type = ContentTypeFor(fileName);
            if (type is null) return Problem("file", "Only images (JPG, PNG, GIF, WEBP, BMP, TIFF), PDF and office documents can be attached.");

            using var ms = new MemoryStream();
            await file.CopyToAsync(ms);
            var data = ms.ToArray();
            if (!LooksLike(type, data)) return Problem("file", "The file content does not match its type. Is the file damaged?");

            var a = new Attachment
            {
                Module = handler.Def.Key, RecordId = recordId, FileName = fileName, ContentType = type,
                Data = data, Size = data.Length, Caption = caption.Length == 0 ? null : caption.Length > 300 ? caption[..300] : caption,
                CreatedBy = user.UserName,
            };
            db.Attachments.Add(a);
            db.Log("Attach", $"Attached '{a.FileName}' to {handler.Def.Singular.ToLowerInvariant()}", handler.Def.EntityType.Name, recordId);
            await db.SaveChangesAsync();
            return Results.Created($"/api/attachments/{a.Id}", new { a.Id, a.Module, a.RecordId, a.FileName, a.ContentType, a.Size, a.Caption, a.CreatedAt, a.CreatedBy });
        }).RequireAuthorization(Policies.CanEdit).DisableAntiforgery();

        g.MapDelete("/{id:guid}", async (Guid id, ParishDbContext db, ModuleRegistry reg) =>
        {
            var a = await db.Attachments.FirstOrDefaultAsync(x => x.Id == id);
            if (a is null) return Results.NotFound();
            db.Attachments.Remove(a);
            var entity = reg.TryGet(a.Module, out var h) ? h.Def.EntityType.Name : a.Module;
            db.Log("Detach", $"Removed attachment '{a.FileName}'", entity, a.RecordId);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization(Policies.CanEdit);
    }

    private static IResult Problem(string field, string message) =>
        Results.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });

    private static string SafeAscii(string name)
    {
        var s = new string(name.Select(c => c is >= ' ' and < (char)127 and not '"' and not '\\' ? c : '_').ToArray());
        return s.Length == 0 ? "file" : s;
    }

    /// <summary>Checks the first bytes of images and PDFs so a renamed file cannot pass as one.</summary>
    private static bool LooksLike(string type, byte[] d)
    {
        bool Starts(params byte[] sig) => d.Length >= sig.Length && d.AsSpan(0, sig.Length).SequenceEqual(sig);
        return type switch
        {
            "image/jpeg" => Starts(0xFF, 0xD8, 0xFF),
            "image/png" => Starts(0x89, 0x50, 0x4E, 0x47),
            "image/gif" => Starts(0x47, 0x49, 0x46, 0x38),
            "image/webp" => Starts(0x52, 0x49, 0x46, 0x46) && d.Length > 12 && d[8] == 0x57 && d[9] == 0x45 && d[10] == 0x42 && d[11] == 0x50,
            "image/bmp" => Starts(0x42, 0x4D),
            "image/tiff" => Starts(0x49, 0x49, 0x2A, 0x00) || Starts(0x4D, 0x4D, 0x00, 0x2A),
            "application/pdf" => Starts(0x25, 0x50, 0x44, 0x46),
            _ => true,
        };
    }
}

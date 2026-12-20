using Microsoft.EntityFrameworkCore;

namespace ParishNext.Api.Data;

/// <summary>
/// A photo or scanned document attached to any module record (module key + record id).
/// Replaces the legacy <c>&lt;table&gt;_photo</c> twin tables (one base64 image per record).
/// </summary>
[Index(nameof(Module), nameof(RecordId))]
public class Attachment
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public string Module { get; set; } = "";
    public Guid RecordId { get; set; }
    public string FileName { get; set; } = "";
    public string ContentType { get; set; } = "application/octet-stream";
    public byte[] Data { get; set; } = [];
    public long Size { get; set; }
    public string? Caption { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public string? CreatedBy { get; set; }
}

public partial class ParishDbContext
{
    public DbSet<Attachment> Attachments => Set<Attachment>();
}

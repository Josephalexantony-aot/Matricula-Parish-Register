using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Cdms.Api.Security;

namespace Cdms.Api.Data;

public partial class ParishDbContext(DbContextOptions<ParishDbContext> options, CurrentUser? currentUser = null) : DbContext(options)
{
    public DbSet<ParishSettings> Settings => Set<ParishSettings>();
    public DbSet<Ward> Wards => Set<Ward>();
    public DbSet<Family> Families => Set<Family>();
    public DbSet<Parishioner> Parishioners => Set<Parishioner>();
    public DbSet<BaptismRecord> BaptismRecords => Set<BaptismRecord>();
    public DbSet<CertificateIssue> Certificates => Set<CertificateIssue>();
    public DbSet<CertificateRevision> CertificateRevisions => Set<CertificateRevision>();
    public DbSet<ImportRun> ImportRuns => Set<ImportRun>();
    public DbSet<AppUser> Users => Set<AppUser>();
    public DbSet<AuditEntry> AuditLog => Set<AuditEntry>();

    /// <summary>Switched off for bulk work such as the legacy import, which is logged as one entry instead.</summary>
    public bool AuditEnabled { get; set; } = true;

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<ParishSettings>().ToTable("ParishSettings").Property(x => x.Id).ValueGeneratedNever();

        b.Entity<Ward>(e =>
        {
            e.HasIndex(x => x.WardNo).IsUnique();
            e.HasIndex(x => x.LegacyId);
        });

        b.Entity<Family>(e =>
        {
            e.HasIndex(x => x.LegacyId);
            e.HasIndex(x => x.Name);
            e.HasIndex(x => x.FamilyNo);
            e.HasOne(x => x.Ward).WithMany().HasForeignKey(x => x.WardId).OnDelete(DeleteBehavior.SetNull);
        });

        b.Entity<Parishioner>(e =>
        {
            e.HasIndex(x => x.LegacyId);
            e.HasIndex(x => x.Name);
            e.HasOne(x => x.Family).WithMany(f => f.Members).HasForeignKey(x => x.FamilyId).OnDelete(DeleteBehavior.SetNull);
        });

        b.Entity<BaptismRecord>(e =>
        {
            e.HasIndex(x => x.LegacyId);
            e.HasIndex(x => x.BaptismName);
            e.HasOne(x => x.Parishioner).WithMany(p => p.BaptismRecords).HasForeignKey(x => x.ParishionerId).OnDelete(DeleteBehavior.SetNull);
        });

        b.Entity<CertificateIssue>(e =>
        {
            e.HasIndex(x => x.SerialNo).IsUnique();
            e.HasIndex(x => x.LegacyId);
            e.HasIndex(x => new { x.SourceModule, x.SourceId });
            e.HasIndex(x => x.ParishionerId);
            e.HasIndex(x => x.FamilyId);
        });

        b.Entity<AppUser>(e =>
        {
            e.ToTable("Users");
            e.HasIndex(x => x.UserName).IsUnique();
            e.Property(x => x.UserName).UseCollation("NOCASE");
        });

        b.Entity<AuditEntry>(e =>
        {
            e.ToTable("AuditLog");
            e.HasIndex(x => x.At);
            e.HasIndex(x => new { x.Entity, x.EntityId });
        });

        // Every module entity is mapped automatically (table = class name + "s"), with an index on LegacyId.
        // Module entities hold plain Guid? link columns (no navigation properties), so no relationship config is needed.
        foreach (var t in Modules.Catalog.EntityTypes.Distinct())
        {
            var e = b.Entity(t);
            e.HasIndex(nameof(Record.LegacyId));
        }
        OnModelCreatingModules(b);
    }

    /// <summary>Optional extra configuration for module entities (indexes etc.) in partial files.</summary>
    partial void OnModelCreatingModules(ModelBuilder b);

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        BeforeSave();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken ct = default)
    {
        BeforeSave();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, ct);
    }

    public void Log(string action, string? summary = null, string? entity = null, Guid? entityId = null) =>
        AuditLog.Add(new AuditEntry { Action = action, Summary = summary, Entity = entity, EntityId = entityId, UserName = currentUser?.UserName });

    private static readonly HashSet<string> NotAudited = [nameof(Record.CreatedAt), nameof(Record.UpdatedAt)];

    private void BeforeSave()
    {
        var now = DateTime.UtcNow;
        var entries = ChangeTracker.Entries<Record>().Where(e => e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted).ToList();
        foreach (var e in entries)
        {
            if (e.State == EntityState.Modified) e.Entity.UpdatedAt = now;
            if (!AuditEnabled) continue;

            var audit = new AuditEntry
            {
                At = now,
                UserName = currentUser?.UserName,
                Entity = e.Metadata.ClrType.Name,
                EntityId = e.Entity.Id,
                Action = e.State switch { EntityState.Added => "Create", EntityState.Deleted => "Delete", _ => "Update" },
                Summary = Describe(e.Entity),
            };
            if (e.State == EntityState.Modified)
            {
                var changes = e.Properties
                    .Where(p => p.IsModified && !NotAudited.Contains(p.Metadata.Name) && !Equals(p.OriginalValue, p.CurrentValue))
                    .ToDictionary(p => p.Metadata.Name, p => new[] { Fmt(p.OriginalValue), Fmt(p.CurrentValue) });
                if (changes.Count == 0) continue;
                audit.Changes = JsonSerializer.Serialize(changes);
            }
            else if (e.State == EntityState.Deleted)
            {
                audit.Changes = JsonSerializer.Serialize(e.Properties.ToDictionary(p => p.Metadata.Name, p => Fmt(p.OriginalValue)));
            }
            AuditLog.Add(audit);
        }
    }

    private static string? Fmt(object? v) => v switch
    {
        null => null,
        DateOnly d => d.ToString("yyyy-MM-dd"),
        DateTime dt => dt.ToString("O"),
        _ => Convert.ToString(v, System.Globalization.CultureInfo.InvariantCulture),
    };

    /// <summary>Human-readable label for the audit log, e.g. the person's or family's name.</summary>
    private static string? Describe(Record r)
    {
        foreach (var name in new[] { "Name", "BaptismName", "Title", "FamilyName" })
            if (r.GetType().GetProperty(name)?.GetValue(r) is string s && s.Length > 0) return s;
        return null;
    }
}

public static class DbSetup
{
    /// <summary>
    /// Default: C:\ProgramData\CDMS\cdms.db — survives app updates/reinstalls and is writable by the service.
    /// Override with Database:Path (relative paths are resolved from the app folder).
    /// </summary>
    public static string ResolveDbPath(IConfiguration cfg, string contentRoot)
    {
        var path = cfg["Database:Path"];
        if (string.IsNullOrWhiteSpace(path))
            path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), "CDMS", "cdms.db");
        else if (!Path.IsPathRooted(path))
            path = Path.Combine(contentRoot, path);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        return path;
    }

    public static DbContextOptions<ParishDbContext> Options(string dbPath) =>
        new DbContextOptionsBuilder<ParishDbContext>().UseSqlite($"Data Source={dbPath}").Options;
}

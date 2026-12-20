namespace ParishNext.Api.Data;

public static class Roles
{
    /// <summary>Everything, including users, backups/restore, settings and deleting records.</summary>
    public const string Admin = "Admin";
    /// <summary>Office staff: add and edit records, issue certificates.</summary>
    public const string Clerk = "Clerk";
    /// <summary>Read-only access (e.g. assistant priest, auditor).</summary>
    public const string Viewer = "Viewer";
    public static readonly string[] All = [Admin, Clerk, Viewer];

    /// <summary>Names shown to people (stored values stay Admin / Clerk / Viewer).</summary>
    public static string Label(string role) => role switch
    {
        Admin => "Vicar",
        Clerk => "Parish Secretary",
        Viewer => "Trustee (view only)",
        _ => role,
    };
}

public class AppUser
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public string UserName { get; set; } = "";
    public string DisplayName { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string Role { get; set; } = Roles.Clerk;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? LastLoginAt { get; set; }
}

/// <summary>Who changed what and when. Written automatically on every save (replaces the old opr_status log).</summary>
public class AuditEntry
{
    public long Id { get; set; }
    public DateTime At { get; set; } = DateTime.UtcNow;
    public string? UserName { get; set; }
    /// <summary>Create, Update, Delete, Login, LoginFailed, Backup, Restore, Import…</summary>
    public string Action { get; set; } = "";
    public string? Entity { get; set; }
    public Guid? EntityId { get; set; }
    public string? Summary { get; set; }
    /// <summary>JSON: {"Field": ["old", "new"], …} for updates, the full record for deletes.</summary>
    public string? Changes { get; set; }
}

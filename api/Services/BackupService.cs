using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;

namespace Cdms.Api.Services;

public record BackupInfo(string Name, long SizeBytes, DateTime CreatedAt, string Kind);

/// <summary>
/// Consistent SQLite backups (VACUUM INTO works while the app is in use) kept in a "backups" folder next to the database.
/// Automatic backups run daily; the newest 30 automatic ones are kept. Manual, pre-restore and pre-clean-up backups are never pruned.
/// </summary>
public partial class BackupService(string dbPath, ILogger<BackupService> log)
{
    public string Folder { get; } = Path.Combine(Path.GetDirectoryName(dbPath)!, "backups");
    private const int KeepAutomatic = 30;
    private static readonly SemaphoreSlim Gate = new(1, 1);

    // Backups of earlier versions are renamed to cdms-… by the installer when it moves the data (1.7.0).
    [GeneratedRegex(@"^cdms-(auto|manual|before-restore|before-cleanup)-\d{8}-\d{6}\.db$")]
    private static partial Regex ValidName();

    public static bool IsValidName(string name) => ValidName().IsMatch(name);

    public string PathOf(string name) =>
        IsValidName(name) ? Path.Combine(Folder, name) : throw new ArgumentException("Invalid backup name.");

    public IReadOnlyList<BackupInfo> List()
    {
        if (!Directory.Exists(Folder)) return [];
        return new DirectoryInfo(Folder).GetFiles("*.db")
            .Where(f => IsValidName(f.Name))
            .OrderByDescending(f => f.Name[^18..])
            .Select(f => new BackupInfo(f.Name, f.Length, f.CreationTimeUtc, f.Name.Contains("-auto-") ? "Automatic" : f.Name.Contains("-manual-") ? "Manual" : f.Name.Contains("-before-cleanup-") ? "Before clean-up" : "Before restore"))
            .ToList();
    }

    public async Task<BackupInfo> CreateAsync(string kind)
    {
        await Gate.WaitAsync();
        try
        {
            Directory.CreateDirectory(Folder);
            var name = $"cdms-{kind}-{DateTime.Now:yyyyMMdd-HHmmss}.db";
            var target = Path.Combine(Folder, name);
            await using (var conn = new SqliteConnection($"Data Source={dbPath}"))
            {
                await conn.OpenAsync();
                await using var cmd = conn.CreateCommand();
                cmd.CommandText = "VACUUM INTO $target";
                cmd.Parameters.AddWithValue("$target", target);
                await cmd.ExecuteNonQueryAsync();
            }
            if (kind == "auto") Prune();
            log.LogInformation("Backup created: {Name}", name);
            var fi = new FileInfo(target);
            return new BackupInfo(name, fi.Length, fi.CreationTimeUtc, kind);
        }
        finally { Gate.Release(); }
    }

    /// <summary>A consistent copy of the live database in the temp folder, for downloading. The caller deletes it.</summary>
    public async Task<string> CopyForDownloadAsync()
    {
        await Gate.WaitAsync();
        try
        {
            var target = Path.Combine(Path.GetTempPath(), $"cdms-download-{Guid.NewGuid():N}.db");
            await using var conn = new SqliteConnection($"Data Source={dbPath}");
            await conn.OpenAsync();
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = "VACUUM INTO $target";
            cmd.Parameters.AddWithValue("$target", target);
            await cmd.ExecuteNonQueryAsync();
            return target;
        }
        finally { Gate.Release(); }
    }

    public DateTime? LastAutomatic() => List().Where(b => b.Kind == "Automatic").Select(b => (DateTime?)b.CreatedAt).FirstOrDefault();

    /// <summary>Checks that a file is a CDMS database before it is allowed to replace the live one.</summary>
    public static string? Validate(string file)
    {
        try
        {
            using var conn = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = file, Mode = SqliteOpenMode.ReadOnly, Pooling = false }.ToString());
            conn.Open();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = "SELECT count(*) FROM sqlite_master WHERE type='table' AND name IN ('Families','Parishioners','__EFMigrationsHistory')";
            return Convert.ToInt64(cmd.ExecuteScalar()) == 3 ? null : "This file is not a CDMS backup.";
        }
        catch (SqliteException) { return "This file is not a valid database."; }
    }

    /// <summary>Replaces the live database with a backup. A "before-restore" backup of the current data is taken first.</summary>
    public async Task<BackupInfo> RestoreAsync(string sourceFile)
    {
        var problem = Validate(sourceFile);
        if (problem is not null) throw new InvalidOperationException(problem);
        var safety = await CreateAsync("before-restore");
        await Gate.WaitAsync();
        try
        {
            SqliteConnection.ClearAllPools();
            foreach (var ext in new[] { "-wal", "-shm" }) if (File.Exists(dbPath + ext)) File.Delete(dbPath + ext);
            File.Copy(sourceFile, dbPath, overwrite: true);
            log.LogWarning("Database restored from {File}; previous data saved as {Safety}", sourceFile, safety.Name);
            return safety;
        }
        finally { Gate.Release(); }
    }

    private void Prune()
    {
        foreach (var old in List().Where(b => b.Kind == "Automatic").Skip(KeepAutomatic))
            File.Delete(Path.Combine(Folder, old.Name));
    }
}

/// <summary>Takes an automatic backup at start-up if the last one is older than a day, then checks every hour.</summary>
public class DailyBackupJob(BackupService backups, ILogger<DailyBackupJob> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        await Task.Delay(TimeSpan.FromSeconds(30), ct); // let the app finish starting (and migrations run)
        while (!ct.IsCancellationRequested)
        {
            try
            {
                var last = backups.LastAutomatic();
                if (last is null || DateTime.UtcNow - last > TimeSpan.FromHours(24)) await backups.CreateAsync("auto");
            }
            catch (Exception ex) { log.LogError(ex, "Automatic backup failed"); }
            await Task.Delay(TimeSpan.FromHours(1), ct);
        }
    }
}

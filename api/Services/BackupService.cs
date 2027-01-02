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

    /// <summary>
    /// A consistent copy of the live database in the temp folder, for the open "Download Backup" button. The caller deletes it.
    /// The copy carries every record but NOT the administrator password: the password hashes are blanked and the file is
    /// rebuilt, so they cannot be recovered from it (anyone who can reach CDMS can download, so the copy must not hand out the
    /// key to the protected Backups / Clean-up pages). Restoring such a copy keeps the parish's current password (RestoreAsync).
    /// </summary>
    public async Task<string> CopyForDownloadAsync()
    {
        await Gate.WaitAsync();
        var target = Path.Combine(Path.GetTempPath(), $"cdms-download-{Guid.NewGuid():N}.db");
        try
        {
            await using (var conn = new SqliteConnection($"Data Source={dbPath}"))
            {
                await conn.OpenAsync();
                await using var cmd = conn.CreateCommand();
                cmd.CommandText = "VACUUM INTO $target";
                cmd.Parameters.AddWithValue("$target", target);
                await cmd.ExecuteNonQueryAsync();
            }
            await using (var copy = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = target, Pooling = false }.ToString()))
            {
                await copy.OpenAsync();
                await using var cmd = copy.CreateCommand();
                // secure_delete overwrites the old values; VACUUM then rebuilds the file without any free pages
                cmd.CommandText = "PRAGMA secure_delete = ON; UPDATE Users SET PasswordHash = ''; VACUUM;";
                await cmd.ExecuteNonQueryAsync();
            }
            return target;
        }
        catch
        {
            try { File.Delete(target); } catch { /* best effort */ }
            throw;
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

    /// <summary>The old system's database (parish.sl3): it has the old "family" and "parishioner" tables.</summary>
    public static bool IsOldSystemFile(string file)
    {
        try
        {
            using var conn = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = file, Mode = SqliteOpenMode.ReadOnly, Pooling = false }.ToString());
            conn.Open();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = "SELECT count(*) FROM sqlite_master WHERE type='table' AND lower(name) IN ('family','parishioner')";
            return Convert.ToInt64(cmd.ExecuteScalar()) == 2;
        }
        catch (SqliteException) { return false; }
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
            // The administrator account(s) of the database being replaced: kept, so a restore never changes the password
            // (a downloaded copy has none, and an older backup would otherwise bring back an old password).
            var currentUsers = ReadUsers(dbPath);
            SqliteConnection.ClearAllPools();
            foreach (var ext in new[] { "-wal", "-shm", "-journal" }) if (File.Exists(dbPath + ext)) File.Delete(dbPath + ext);
            File.Copy(sourceFile, dbPath, overwrite: true);
            if (currentUsers.Count > 0) WriteUsers(dbPath, currentUsers);
            log.LogWarning("Database restored from {File}; previous data saved as {Safety}", sourceFile, safety.Name);
            return safety;
        }
        finally { Gate.Release(); }
    }

    /// <summary>Every row of the Users table, as column → value.</summary>
    private static List<Dictionary<string, object?>> ReadUsers(string file)
    {
        var rows = new List<Dictionary<string, object?>>();
        using var conn = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = file, Pooling = false }.ToString());
        conn.Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT * FROM Users";
        try
        {
            using var r = cmd.ExecuteReader();
            while (r.Read())
                rows.Add(Enumerable.Range(0, r.FieldCount).ToDictionary(r.GetName, i => r.IsDBNull(i) ? null : r.GetValue(i)));
        }
        catch (SqliteException) { /* no Users table: nothing to keep */ }
        return rows;
    }

    /// <summary>Replaces the Users table's rows with the given ones (columns both sides have; the restored file may be older).</summary>
    private static void WriteUsers(string file, List<Dictionary<string, object?>> rows)
    {
        using var conn = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = file, Pooling = false }.ToString());
        conn.Open();
        var cols = new List<string>();
        using (var info = conn.CreateCommand())
        {
            info.CommandText = "PRAGMA table_info(Users)";
            using var r = info.ExecuteReader();
            while (r.Read()) cols.Add(r.GetString(1));
        }
        if (cols.Count == 0) return;
        var common = cols.Where(c => rows[0].ContainsKey(c)).ToList();
        using var tx = conn.BeginTransaction();
        using (var del = conn.CreateCommand()) { del.Transaction = tx; del.CommandText = "DELETE FROM Users"; del.ExecuteNonQuery(); }
        foreach (var row in rows)
        {
            using var ins = conn.CreateCommand();
            ins.Transaction = tx;
            ins.CommandText = $"INSERT INTO Users ({string.Join(", ", common.Select(c => $"\"{c}\""))}) VALUES ({string.Join(", ", common.Select((_, i) => $"$p{i}"))})";
            for (var i = 0; i < common.Count; i++) ins.Parameters.AddWithValue($"$p{i}", row[common[i]] ?? DBNull.Value);
            ins.ExecuteNonQuery();
        }
        tx.Commit();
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

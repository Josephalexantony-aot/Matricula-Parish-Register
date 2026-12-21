using System.Collections.Concurrent;
using System.Security.Cryptography;

namespace Matricula.Api.Services;

/// <summary>
/// Holds a certificate PDF in memory for a few minutes so a phone on the same Wi-Fi can download it by scanning a QR code.
/// Nothing is written to disk. The link works for <see cref="Lifetime"/>; after the first download it stays valid for only
/// <see cref="Grace"/> (a phone's browser may retry), then the file is gone.
/// </summary>
public sealed class PhoneShareStore
{
    public const int MaxBytes = 25 * 1024 * 1024;
    public const int MaxActive = 20;
    public static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(10);
    public static readonly TimeSpan Grace = TimeSpan.FromSeconds(90);

    private sealed class Entry(byte[] data, string fileName)
    {
        public byte[] Data { get; } = data;
        public string FileName { get; } = fileName;
        public DateTime Expires { get; } = DateTime.UtcNow + Lifetime;
        public DateTime? FirstDownload { get; set; }
    }

    private readonly ConcurrentDictionary<string, Entry> _items = new();

    /// <summary>Stores the file and returns its secret token (192 random bits), or null when too many shares are active.</summary>
    public string? Add(byte[] data, string fileName)
    {
        Purge();
        if (_items.Count >= MaxActive) return null;
        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(24)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        _items[token] = new Entry(data, fileName);
        return token;
    }

    public (byte[] Data, string FileName)? Take(string token)
    {
        Purge();
        if (!_items.TryGetValue(token, out var e)) return null;
        e.FirstDownload ??= DateTime.UtcNow;
        return (e.Data, e.FileName);
    }

    /// <summary>"waiting", "downloaded" or "expired".</summary>
    public string Status(string token)
    {
        Purge();
        return !_items.TryGetValue(token, out var e) ? "expired" : e.FirstDownload is null ? "waiting" : "downloaded";
    }

    public bool Remove(string token) => _items.TryRemove(token, out _);

    private void Purge()
    {
        var now = DateTime.UtcNow;
        foreach (var (k, e) in _items)
            if (now > e.Expires || (e.FirstDownload is DateTime d && now - d > Grace)) _items.TryRemove(k, out _);
    }
}

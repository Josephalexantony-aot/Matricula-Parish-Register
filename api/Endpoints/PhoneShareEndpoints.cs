using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Matricula.Api.Data;
using Matricula.Api.Security;
using Matricula.Api.Services;

namespace Matricula.Api.Endpoints;

/// <summary>
/// "Send to phone": the browser uploads the certificate PDF, the server keeps it for a few minutes under a secret link, and
/// a phone on the same Wi-Fi opens that link (from a QR code) to download it. No internet is involved.
/// </summary>
public static class PhoneShareEndpoints
{
    private static readonly string[] VirtualNames = ["vethernet", "virtualbox", "vmware", "docker", "wsl", "hyper-v", "bluetooth", "loopback", "tailscale", "zerotier", "vpn"];

    public static void MapPhoneShare(this WebApplication app)
    {
        var g = app.MapGroup("/api/phone-share");

        g.MapPost("", async (HttpRequest req, ParishDbContext db, PhoneShareStore store, IServer server, string? fileName) =>
        {
            if (req.ContentLength is > PhoneShareStore.MaxBytes) return Results.Problem("The file is too large.", statusCode: 413);
            using var ms = new MemoryStream();
            var buffer = new byte[81920]; int n;
            while ((n = await req.Body.ReadAsync(buffer)) > 0)
            {
                if (ms.Length + n > PhoneShareStore.MaxBytes) return Results.Problem("The file is too large.", statusCode: 413);
                ms.Write(buffer, 0, n);
            }
            var data = ms.ToArray();
            if (data.Length < 5 || data[0] != '%' || data[1] != 'P' || data[2] != 'D' || data[3] != 'F')
                return Results.Problem("Only PDF files can be sent.", statusCode: 400);

            var safe = Regex.Replace(fileName ?? "certificate.pdf", @"[^A-Za-z0-9._-]", "-").Trim('-', '.');
            if (!safe.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase)) safe += ".pdf";
            var token = store.Add(data, safe.Length > 80 ? safe[..76] + ".pdf" : safe);
            if (token is null) return Results.Problem("Too many files are waiting to be collected. Try again in a few minutes.", statusCode: 429);

            db.Log("PhoneShare", $"Prepared '{safe}' to send to a phone (link valid {PhoneShareStore.Lifetime.TotalMinutes:0} minutes)");
            await db.SaveChangesAsync();

            // Is the service reachable from other devices at all? (The installer's "office network" option binds all addresses.)
            var bound = server.Features.Get<IServerAddressesFeature>()?.Addresses ?? [];
            var lanEnabled = IsOpenToNetwork(bound);

            return Results.Ok(new
            {
                token,
                path = $"/d/{token}",
                scheme = req.Scheme,
                port = req.Host.Port ?? (req.Scheme == "https" ? 443 : 80),
                expiresInSeconds = (int)PhoneShareStore.Lifetime.TotalSeconds,
                lanEnabled,
                addresses = LocalAddresses(),
            });
        }).RequireAuthorization(Policies.CanEdit);

        g.MapGet("/{token}/status", (string token, PhoneShareStore store) => Results.Ok(new { status = store.Status(token) }));
        g.MapDelete("/{token}", (string token, PhoneShareStore store) => { store.Remove(token); return Results.NoContent(); }).RequireAuthorization(Policies.CanEdit);

        // The phone's download. No sign-in (a phone has none): the 192-bit random token is the key, and it expires.
        app.MapGet("/d/{token}", (string token, HttpResponse res, PhoneShareStore store) =>
        {
            var file = store.Take(token);
            if (file is null) return Results.Content("<!doctype html><meta name=viewport content='width=device-width'><body style='font-family:sans-serif;padding:2rem'><h3>This link has expired</h3><p>Ask the parish office to send the certificate again.</p>", "text/html", statusCode: 404);
            res.Headers.CacheControl = "no-store";
            res.Headers["X-Content-Type-Options"] = "nosniff";
            return Results.File(file.Value.Data, "application/pdf", file.Value.FileName);
        }).AllowAnonymous();
    }

    /// <summary>True when the service listens on more than this PC's own loopback ("localhost").</summary>
    private static bool IsOpenToNetwork(IEnumerable<string> urls) => urls.Any(a =>
    {
        var rest = a.Contains("://") ? a[(a.IndexOf("://", StringComparison.Ordinal) + 3)..] : a;
        var hostPort = rest.Split('/')[0];
        var host = (hostPort.LastIndexOf(':') > 0 ? hostPort[..hostPort.LastIndexOf(':')] : hostPort).Trim('[', ']');
        if (host is "+" or "*" or "0.0.0.0" or "::") return true;
        return IPAddress.TryParse(host, out var ip) && !IPAddress.IsLoopback(ip);
    });

    /// <summary>This PC's addresses on the office network, real network cards first (virtual ones such as Docker or WSL are marked).</summary>
    private static object[] LocalAddresses() =>
        NetworkInterface.GetAllNetworkInterfaces()
            .Where(ni => ni.OperationalStatus == OperationalStatus.Up && ni.NetworkInterfaceType is not (NetworkInterfaceType.Loopback or NetworkInterfaceType.Tunnel))
            .SelectMany(ni =>
            {
                var props = ni.GetIPProperties();
                var hasGateway = props.GatewayAddresses.Any(x => x.Address.AddressFamily == AddressFamily.InterNetwork && !x.Address.Equals(IPAddress.Any));
                var virt = VirtualNames.Any(v => (ni.Name + " " + ni.Description).Contains(v, StringComparison.OrdinalIgnoreCase));
                return props.UnicastAddresses
                    .Where(a => a.Address.AddressFamily == AddressFamily.InterNetwork && IsPrivate(a.Address))
                    .Select(a => new { ip = a.Address.ToString(), name = ni.Name, virtualAdapter = virt, hasGateway });
            })
            .OrderBy(a => a.virtualAdapter).ThenByDescending(a => a.hasGateway)
            .Cast<object>().ToArray();

    private static bool IsPrivate(IPAddress a)
    {
        var b = a.GetAddressBytes();
        return b[0] == 10 || (b[0] == 172 && b[1] is >= 16 and <= 31) || (b[0] == 192 && b[1] == 168);
    }
}

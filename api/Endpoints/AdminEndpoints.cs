using System.Collections.Concurrent;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;
using Cdms.Api.Security;

namespace Cdms.Api.Endpoints;

public record AdminPasswordInput(string Password);
public record AdminChangePasswordInput(string CurrentPassword, string NewPassword);

/// <summary>
/// There is no sign-in: the app opens straight to the dashboard for everyone. Only the system administrator's pages
/// (Backups, Data clean-up) are protected, by the administrator password. Unlocking gives a short browser session
/// (a cookie with the Admin role) that ends after 30 idle minutes, when the browser closes, or with "Lock".
///
/// The password is stored on an account with the Admin role (table Users). Installations from before this change keep
/// working: any active Vicar-level account's password unlocks. A new installation sets the password on first use.
/// </summary>
public static class AdminEndpoints
{
    private static readonly PasswordHasher<AppUser> Hasher = new();
    private const int MaxFailures = 5;
    private static readonly TimeSpan LockFor = TimeSpan.FromMinutes(5);
    private const string AdminUserName = "admin";
    // Wrong passwords are counted per computer, so one PC guessing cannot lock the others out.
    private static readonly ConcurrentDictionary<string, (int Count, DateTime Until)> Failures = new();

    public static void MapAdmin(this WebApplication app)
    {
        var g = app.MapGroup("/api/admin");

        // Whether an administrator password exists yet, and whether this browser has unlocked the admin pages.
        g.MapGet("/state", async (ParishDbContext db, HttpContext ctx) => new
        {
            passwordSet = await db.Users.AnyAsync(u => u.Role == Roles.Admin && u.IsActive),
            unlocked = ctx.User.IsInRole(Roles.Admin),
        });

        // New installation only: set the administrator password (there is no other way in).
        g.MapPost("/setup", async (ParishDbContext db, HttpContext ctx, AdminPasswordInput input) =>
        {
            if (await db.Users.AnyAsync(u => u.Role == Roles.Admin && u.IsActive))
                return Results.Conflict(new { title = "The administrator password is already set." });
            var errors = ValidatePassword(input.Password);
            if (errors.Count > 0) return Results.ValidationProblem(errors);

            // An old, disabled "admin" account may exist: reuse its row rather than clash with the unique user name.
            var user = await db.Users.FirstOrDefaultAsync(u => u.UserName == AdminUserName);
            if (user is null) { user = new AppUser { UserName = AdminUserName }; db.Users.Add(user); }
            user.DisplayName = "System administrator";
            user.Role = Roles.Admin;
            user.IsActive = true;
            user.PasswordHash = Hasher.HashPassword(user, input.Password);
            db.Log("AdminPasswordSet", "Administrator password set");
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { return Results.Conflict(new { title = "The administrator password is already set." }); }
            await SignIn(ctx, user);
            return Results.NoContent();
        });

        g.MapPost("/unlock", async (ParishDbContext db, HttpContext ctx, AdminPasswordInput input) =>
        {
            var who = ctx.Connection.RemoteIpAddress?.ToString() ?? "local";
            if (Failures.TryGetValue(who, out var f) && f.Count >= MaxFailures && f.Until > DateTime.UtcNow)
                return Results.Problem($"Too many wrong passwords. Try again after {f.Until.ToLocalTime():HH:mm}.", statusCode: 429);

            var admins = await db.Users.Where(u => u.Role == Roles.Admin && u.IsActive).ToListAsync();
            var user = admins.FirstOrDefault(u => Hasher.VerifyHashedPassword(u, u.PasswordHash, input.Password ?? "") != PasswordVerificationResult.Failed);
            if (user is null)
            {
                Failures.AddOrUpdate(who, _ => (1, DateTime.UtcNow + LockFor), (_, old) => (old.Count + 1, DateTime.UtcNow + LockFor));
                db.Log("AdminUnlockFailed", $"Wrong administrator password from {who}");
                await db.SaveChangesAsync();
                return Results.Problem("Wrong administrator password.", statusCode: 401);
            }
            Failures.TryRemove(who, out _);
            user.LastLoginAt = DateTime.UtcNow;
            db.Log("AdminUnlocked", $"Administrator pages opened from {who}");
            await db.SaveChangesAsync();
            await SignIn(ctx, user);
            return Results.NoContent();
        });

        g.MapPost("/lock", async (HttpContext ctx) =>
        {
            await ctx.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.NoContent();
        });

        g.MapPost("/change-password", async (ParishDbContext db, HttpContext ctx, AdminChangePasswordInput input) =>
        {
            var id = Guid.TryParse(ctx.User.FindFirstValue(ClaimTypes.NameIdentifier), out var gid) ? gid : (Guid?)null;
            var user = await db.Users.FirstOrDefaultAsync(u => u.Id == id);
            if (user is null) return Results.Unauthorized();
            if (Hasher.VerifyHashedPassword(user, user.PasswordHash, input.CurrentPassword ?? "") == PasswordVerificationResult.Failed)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["currentPassword"] = ["The current password is wrong."] });
            var errors = ValidatePassword(input.NewPassword);
            if (errors.Count > 0) return Results.ValidationProblem(errors);
            user.PasswordHash = Hasher.HashPassword(user, input.NewPassword);
            db.Log("AdminPasswordChanged", "Administrator password changed");
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization(Policies.Admin);
    }

    private static async Task SignIn(HttpContext ctx, AppUser user)
    {
        var identity = new ClaimsIdentity(
        [
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, "Administrator"),
            new Claim(ClaimTypes.Role, Roles.Admin),
        ], CookieAuthenticationDefaults.AuthenticationScheme);
        await ctx.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity),
            new AuthenticationProperties { IsPersistent = false });
    }

    private static Dictionary<string, string[]> ValidatePassword(string? password)
    {
        var e = new Dictionary<string, string[]>();
        if (string.IsNullOrEmpty(password) || password.Length < 8) e["password"] = ["The password must have at least 8 characters."];
        return e;
    }
}

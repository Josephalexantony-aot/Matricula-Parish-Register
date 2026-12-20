using System.Collections.Concurrent;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using ParishNext.Api.Data;
using ParishNext.Api.Security;

namespace ParishNext.Api.Endpoints;

public record LoginInput(string UserName, string Password);
public record SetupInput(string UserName, string DisplayName, string Password);
public record ChangePasswordInput(string CurrentPassword, string NewPassword);
public record UserInput(string UserName, string DisplayName, string Role, bool IsActive, string? Password);

public static class AuthEndpoints
{
    private static readonly PasswordHasher<AppUser> Hasher = new();
    private const int MaxFailures = 5;
    private static readonly TimeSpan LockFor = TimeSpan.FromMinutes(5);
    private static readonly ConcurrentDictionary<string, (int Count, DateTime Until)> Failures = new(StringComparer.OrdinalIgnoreCase);

    public static void MapAuth(this WebApplication app)
    {
        var auth = app.MapGroup("/api/auth");

        // Tells the UI whether to show first-run setup, the login screen, or the app.
        auth.MapGet("/state", async (ParishDbContext db, HttpContext ctx) => new
        {
            setupRequired = !await db.Users.AnyAsync(),
            user = ctx.User.Identity?.IsAuthenticated == true ? UserInfo(ctx.User) : null,
        }).AllowAnonymous();

        // First run only: create the first administrator.
        auth.MapPost("/setup", async (ParishDbContext db, HttpContext ctx, SetupInput input) =>
        {
            if (await db.Users.AnyAsync()) return Results.Conflict(new { title = "Setup has already been completed." });
            var errors = ValidateNew(input.UserName, input.Password);
            if (errors.Count > 0) return Results.ValidationProblem(errors);
            var user = new AppUser { UserName = input.UserName.Trim(), DisplayName = Clean(input.DisplayName) ?? input.UserName.Trim(), Role = Roles.Admin };
            user.PasswordHash = Hasher.HashPassword(user, input.Password);
            db.Users.Add(user);
            db.Log("Setup", $"First account '{user.UserName}' ({Roles.Label(user.Role)}, full access) created");
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException)
            {
                // Two setup requests at once (e.g. a double click): the first one wins.
                return Results.Conflict(new { title = "Setup has already been completed. Please sign in." });
            }
            await SignIn(ctx, user);
            return Results.Ok(UserInfo(user));
        }).AllowAnonymous();

        auth.MapPost("/login", async (ParishDbContext db, HttpContext ctx, LoginInput input) =>
        {
            var name = input.UserName?.Trim() ?? "";
            if (Failures.TryGetValue(name, out var f) && f.Count >= MaxFailures && f.Until > DateTime.UtcNow)
                return Results.Problem($"Too many wrong passwords. Try again after {f.Until.ToLocalTime():HH:mm}.", statusCode: 429);

            var user = await db.Users.FirstOrDefaultAsync(u => u.UserName == name);
            var ok = user is { IsActive: true } &&
                     Hasher.VerifyHashedPassword(user, user.PasswordHash, input.Password ?? "") != PasswordVerificationResult.Failed;
            if (!ok)
            {
                Failures.AddOrUpdate(name, _ => (1, DateTime.UtcNow + LockFor), (_, old) => (old.Count + 1, DateTime.UtcNow + LockFor));
                db.Log("LoginFailed", $"Failed login for '{name}' from {ctx.Connection.RemoteIpAddress}");
                await db.SaveChangesAsync();
                return Results.Problem("Wrong user name or password.", statusCode: 401);
            }
            Failures.TryRemove(name, out _);
            user!.LastLoginAt = DateTime.UtcNow;
            db.Log("Login", $"'{user.UserName}' signed in from {ctx.Connection.RemoteIpAddress}");
            await db.SaveChangesAsync();
            await SignIn(ctx, user);
            return Results.Ok(UserInfo(user));
        }).AllowAnonymous();

        auth.MapPost("/logout", async (HttpContext ctx) =>
        {
            await ctx.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.NoContent();
        }).AllowAnonymous();

        auth.MapPost("/change-password", async (ParishDbContext db, HttpContext ctx, ChangePasswordInput input) =>
        {
            var user = await db.Users.FirstOrDefaultAsync(u => u.Id == UserId(ctx.User));
            if (user is null) return Results.Unauthorized();
            if (Hasher.VerifyHashedPassword(user, user.PasswordHash, input.CurrentPassword) == PasswordVerificationResult.Failed)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["currentPassword"] = ["The current password is wrong."] });
            var errors = ValidatePassword(input.NewPassword);
            if (errors.Count > 0) return Results.ValidationProblem(errors);
            user.PasswordHash = Hasher.HashPassword(user, input.NewPassword);
            db.Log("PasswordChanged", $"'{user.UserName}' changed their password");
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization();

        // ------------------------------------------------------------ user management (admin)
        var users = app.MapGroup("/api/users").RequireAuthorization(Policies.Admin);

        users.MapGet("", async (ParishDbContext db) => await db.Users.AsNoTracking().OrderBy(u => u.UserName)
            .Select(u => new { u.Id, u.UserName, u.DisplayName, u.Role, u.IsActive, u.CreatedAt, u.LastLoginAt }).ToListAsync());

        users.MapPost("", async (ParishDbContext db, UserInput input) =>
        {
            var errors = ValidateNew(input.UserName, input.Password ?? "");
            if (!Roles.All.Contains(input.Role)) errors["role"] = ["Unknown role."];
            if (await db.Users.AnyAsync(u => u.UserName == input.UserName.Trim())) errors["userName"] = ["This user name is already taken."];
            if (errors.Count > 0) return Results.ValidationProblem(errors);
            var user = new AppUser { UserName = input.UserName.Trim(), DisplayName = Clean(input.DisplayName) ?? input.UserName.Trim(), Role = input.Role, IsActive = input.IsActive };
            user.PasswordHash = Hasher.HashPassword(user, input.Password!);
            db.Users.Add(user);
            db.Log("UserCreated", $"User '{user.UserName}' ({Roles.Label(user.Role)}) created");
            await db.SaveChangesAsync();
            return Results.Ok(new { user.Id });
        });

        users.MapPut("/{id:guid}", async (ParishDbContext db, HttpContext ctx, Guid id, UserInput input) =>
        {
            var user = await db.Users.FirstOrDefaultAsync(u => u.Id == id);
            if (user is null) return Results.NotFound();
            var errors = new Dictionary<string, string[]>();
            if (!Roles.All.Contains(input.Role)) errors["role"] = ["Unknown role."];
            if (!string.IsNullOrEmpty(input.Password)) foreach (var e in ValidatePassword(input.Password)) errors[e.Key] = e.Value;
            // Never let the system end up without an active administrator.
            var removesAdmin = user.Role == Roles.Admin && (input.Role != Roles.Admin || !input.IsActive);
            if (removesAdmin && !await db.Users.AnyAsync(u => u.Id != id && u.Role == Roles.Admin && u.IsActive))
                errors["role"] = ["At least one active account with Vicar (full) access is required."];
            if (errors.Count > 0) return Results.ValidationProblem(errors);

            user.DisplayName = Clean(input.DisplayName) ?? user.UserName;
            user.Role = input.Role;
            user.IsActive = input.IsActive;
            if (!string.IsNullOrEmpty(input.Password)) user.PasswordHash = Hasher.HashPassword(user, input.Password);
            db.Log("UserUpdated", $"User '{user.UserName}' updated ({Roles.Label(user.Role)}, {(user.IsActive ? "active" : "disabled")}{(string.IsNullOrEmpty(input.Password) ? "" : ", password reset")})");
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    private static async Task SignIn(HttpContext ctx, AppUser user)
    {
        var identity = new ClaimsIdentity(
        [
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.UserName),
            new Claim("display_name", user.DisplayName),
            new Claim(ClaimTypes.Role, user.Role),
        ], CookieAuthenticationDefaults.AuthenticationScheme);
        await ctx.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity),
            new AuthenticationProperties { IsPersistent = false });
    }

    private static Guid? UserId(ClaimsPrincipal p) => Guid.TryParse(p.FindFirstValue(ClaimTypes.NameIdentifier), out var g) ? g : null;

    private static object UserInfo(ClaimsPrincipal p) => new
    {
        id = UserId(p),
        userName = p.FindFirstValue(ClaimTypes.Name),
        displayName = p.FindFirstValue("display_name"),
        role = p.FindFirstValue(ClaimTypes.Role),
    };

    private static object UserInfo(AppUser u) => new { id = u.Id, userName = u.UserName, displayName = u.DisplayName, role = u.Role };

    private static Dictionary<string, string[]> ValidateNew(string? userName, string password)
    {
        var e = ValidatePassword(password);
        if (string.IsNullOrWhiteSpace(userName) || userName.Trim().Length < 3) e["userName"] = ["User name must have at least 3 characters."];
        else if (!userName.Trim().All(c => char.IsLetterOrDigit(c) || c is '.' or '_' or '-')) e["userName"] = ["Use only letters, digits, '.', '_' or '-'."];
        return e;
    }

    private static Dictionary<string, string[]> ValidatePassword(string? password)
    {
        var e = new Dictionary<string, string[]>();
        if (string.IsNullOrEmpty(password) || password.Length < 8) e["password"] = ["Password must have at least 8 characters."];
        return e;
    }

    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}

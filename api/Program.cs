using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Matricula.Api.Security;
using Matricula.Api.Services;
using Microsoft.Extensions.Hosting.WindowsServices;
using Matricula.Api.Data;
using Matricula.Api.Endpoints;
using Matricula.Api.Import;
using Matricula.Api.Modules;

// When installed as a Windows service the working directory is System32, so anchor paths to the exe folder.
var contentRoot = WindowsServiceHelpers.IsWindowsService() ? AppContext.BaseDirectory : Directory.GetCurrentDirectory();

if (args.Length > 0 && args[0].Equals("import", StringComparison.OrdinalIgnoreCase))
    return await RunImportAsync(args, contentRoot);

var builder = WebApplication.CreateBuilder(new WebApplicationOptions { Args = args, ContentRootPath = contentRoot });
builder.Host.UseWindowsService(o => o.ServiceName = "Matricula");

var dbPath = DbSetup.ResolveDbPath(builder.Configuration, contentRoot);
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<CurrentUser>();
builder.Services.AddDbContext<ParishDbContext>(o => o.UseSqlite($"Data Source={dbPath}"));
builder.Services.AddProblemDetails();
builder.Services.AddSingleton(sp => new BackupService(dbPath, sp.GetRequiredService<ILogger<BackupService>>()));
builder.Services.AddHostedService<DailyBackupJob>();
builder.Services.AddSingleton(Catalog.Build());
builder.Services.AddSingleton<PhoneShareStore>();
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(o =>
    {
        o.Cookie.Name = "matricula_auth";
        o.Cookie.HttpOnly = true;
        o.Cookie.SameSite = SameSiteMode.Strict; // blocks cross-site requests (CSRF) for this cookie-based API
        o.ExpireTimeSpan = TimeSpan.FromHours(10);
        o.SlidingExpiration = true;
        // An API: answer 401/403 instead of redirecting to a login page.
        o.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = 401; return Task.CompletedTask; };
        o.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = 403; return Task.CompletedTask; };
    });
builder.Services.AddAuthorizationBuilder()
    .AddPolicy(Policies.Admin, p => p.RequireRole(Roles.Admin))
    .AddPolicy(Policies.CanEdit, p => p.RequireRole(Roles.Admin, Roles.Clerk))
    // Every endpoint needs a signed-in user unless it explicitly allows anonymous access.
    .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

var app = builder.Build();

// Apply schema updates automatically: every parish install upgrades itself safely on start.
using (var scope = app.Services.CreateScope())
    await scope.ServiceProvider.GetRequiredService<ParishDbContext>().Database.MigrateAsync();

app.UseExceptionHandler();
app.UseDefaultFiles();
app.UseStaticFiles(); // the web app's files are public; the data behind /api is not
app.UseAuthentication();
app.UseAuthorization();
app.MapAuth();
app.MapApi();
app.MapSystem();
app.MapModules();
app.MapCertificates();
app.MapPhoneShare();
app.MapRegisters();
app.MapAttachments();
app.MapCalendar();
app.MapReview();
app.MapWards();
app.MapReports();
app.Map("/api/{**rest}", () => Results.NotFound()); // unknown API paths are 404s, never the HTML app
app.MapFallbackToFile("index.html").AllowAnonymous();

app.Logger.LogInformation("Database: {Path}", dbPath);
await app.RunAsync();
return 0;

// ------------------------------------------------------------------------------------------
// Matricula import <path-to-old-parish.sl3> [--db <new-db-path>]
static async Task<int> RunImportAsync(string[] args, string contentRoot)
{
    if (args.Length < 2)
    {
        Console.Error.WriteLine("Usage: Matricula import <path-to-old parish.sl3> [--db <new database path>]");
        return 2;
    }
    var source = args[1];
    if (!File.Exists(source)) { Console.Error.WriteLine($"Not found: {source}"); return 2; }

    var config = new ConfigurationBuilder().SetBasePath(contentRoot)
        .AddJsonFile("appsettings.json", optional: true)
        .AddJsonFile($"appsettings.{Environment.GetEnvironmentVariable("DOTNET_ENVIRONMENT") ?? Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT") ?? "Production"}.json", optional: true)
        .AddCommandLine(args.Skip(2).ToArray(), new Dictionary<string, string> { ["--db"] = "Database:Path" })
        .Build();
    var dbPath = DbSetup.ResolveDbPath(config, contentRoot);

    await using var db = new ParishDbContext(DbSetup.Options(dbPath));
    await db.Database.MigrateAsync();

    Console.WriteLine($"Importing {Path.GetFullPath(source)}");
    Console.WriteLine($"     into {dbPath}");
    ImportReport report;
    try { report = await new LegacyImporter(db).RunAsync(source); }
    catch (InvalidOperationException ex) { Console.Error.WriteLine(ex.Message); return 1; }

    Console.WriteLine();
    Console.WriteLine("Imported (read → saved):");
    foreach (var (table, c) in report.Counts) Console.WriteLine($"  {table,-20} {c[0],6} → {c[1],6}");
    if (report.Notes.Count > 0)
    {
        Console.WriteLine("\nHandled automatically:");
        foreach (var (what, n) in report.Notes.OrderByDescending(x => x.Value)) Console.WriteLine($"  {n,6} × {what}");
    }
    if (report.MissingTablesOrColumns.Count > 0)
        Console.WriteLine("\nNot present in this version: " + string.Join("; ", report.MissingTablesOrColumns));
    Console.WriteLine($"\nRecords to review: {report.Issues.Count}");
    foreach (var g in report.Issues.GroupBy(i => (i.Table, i.Kind)))
        Console.WriteLine($"  {g.Count(),6} × {g.Key.Table}: {g.Key.Kind}");

    var reportFile = Path.Combine(Path.GetDirectoryName(dbPath)!, $"import-report-{DateTime.Now:yyyyMMdd-HHmmss}.json");
    await File.WriteAllTextAsync(reportFile, JsonSerializer.Serialize(report, new JsonSerializerOptions { WriteIndented = true }));
    Console.WriteLine($"\nFull report: {reportFile}");
    return 0;
}

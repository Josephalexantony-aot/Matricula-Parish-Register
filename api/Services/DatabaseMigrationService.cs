using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;

namespace Cdms.Api.Services;

/// <summary>
/// Applies database schema updates when the program starts, so every parish install upgrades itself safely.
/// It runs as a hosted service rather than before the host starts: as a Windows service the program must connect to Windows'
/// service manager within 30 seconds, and doing the migration first used up that time on a slow first start after an install.
/// The web server only starts listening after this has finished, so no request ever sees an old schema.
/// </summary>
public sealed class DatabaseMigrationService(IServiceScopeFactory scopes, ILogger<DatabaseMigrationService> log) : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ParishDbContext>();
        await db.Database.MigrateAsync(cancellationToken);
        log.LogInformation("Database is up to date");
        // Old free-text betrothal dates → the real date fields (only ever fills empty ones).
        var (filled, unreadable) = await BetrothalDates.FillAsync(db, cancellationToken);
        if (filled + unreadable > 0) log.LogInformation("Betrothal dates: {Filled} carried over from the old text, {Unreadable} not readable as dates (left as text)", filled, unreadable);
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}

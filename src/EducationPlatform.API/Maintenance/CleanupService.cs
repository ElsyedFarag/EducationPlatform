using EducationPlatform.Domain.Entities;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.API.Maintenance;

/// <summary>
/// Daily housekeeping so tables that only ever grow stay small:
/// expired or long-revoked refresh tokens, and notifications read more than 90 days ago.
/// </summary>
public class CleanupService : BackgroundService
{
    private static readonly TimeSpan Every = TimeSpan.FromHours(24);
    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<CleanupService> _log;

    public CleanupService(IServiceScopeFactory scopes, ILogger<CleanupService> log) { _scopes = scopes; _log = log; }

    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        // Let the app (and the startup migration) finish before the first run.
        try { await Task.Delay(TimeSpan.FromMinutes(2), stop); } catch (OperationCanceledException) { return; }

        using var timer = new PeriodicTimer(Every);
        do
        {
            try { await RunOnceAsync(stop); }
            catch (OperationCanceledException) { return; }
            catch (Exception ex) { _log.LogError(ex, "Cleanup run failed"); } // never take the host down
        }
        while (await WaitAsync(timer, stop));
    }

    private static async Task<bool> WaitAsync(PeriodicTimer t, CancellationToken stop)
    {
        try { return await t.WaitForNextTickAsync(stop); } catch (OperationCanceledException) { return false; }
    }

    public async Task RunOnceAsync(CancellationToken ct)
    {
        using var scope = _scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var now = DateTimeOffset.UtcNow;
        // Revoked tokens are kept for a week: reuse of a revoked token is how theft is detected.
        var revokedBefore = now.AddDays(-7);
        var readBefore = now.AddDays(-90);

        var tokens = await db.Set<RefreshToken>()
            .Where(t => t.ExpiresAt < now || (t.RevokedAt != null && t.RevokedAt < revokedBefore))
            .ExecuteDeleteAsync(ct);
        var notes = await db.Set<Notification>()
            .Where(n => n.IsRead && n.ReadAt != null && n.ReadAt < readBefore)
            .ExecuteDeleteAsync(ct);
        _log.LogInformation("Cleanup removed {Tokens} refresh tokens and {Notes} notifications", tokens, notes);
    }
}

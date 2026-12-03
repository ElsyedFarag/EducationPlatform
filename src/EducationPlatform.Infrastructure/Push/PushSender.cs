using System.Net;
using System.Text.Json;
using EducationPlatform.Application.Notifications;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using WebPush;

namespace EducationPlatform.Infrastructure.Push;

public class PushSender : IPushSender
{
    private const int MaxParallel = 8;

    private readonly IServiceScopeFactory _scopes;
    private readonly PushSettings _cfg;
    private readonly ILogger<PushSender> _log;
    private readonly WebPushClient _client = new();

    public PushSender(IServiceScopeFactory scopes, IOptions<PushSettings> cfg, ILogger<PushSender> log)
    {
        _scopes = scopes; _cfg = cfg.Value; _log = log;
    }

    /// One-time helper: creates the key pair that identifies this server to the push services.
    public static (string PublicKey, string PrivateKey) GenerateKeys()
    {
        var k = VapidHelper.GenerateVapidKeys();
        return (k.PublicKey, k.PrivateKey);
    }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_cfg.PublicKey) && !string.IsNullOrWhiteSpace(_cfg.PrivateKey) && !string.IsNullOrWhiteSpace(_cfg.Subject);
    public string? PublicKey => IsConfigured ? _cfg.PublicKey : null;

    public void Queue(IReadOnlyCollection<PushMessage> messages)
    {
        if (!IsConfigured || messages.Count == 0) return;
        var copy = messages.ToList();
        // Own scope and own task: the request that created the notifications must not wait for the push services.
        _ = Task.Run(() => DeliverAsync(copy));
    }

    private async Task DeliverAsync(List<PushMessage> messages)
    {
        try
        {
            using var scope = _scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var userIds = messages.Select(m => m.UserId).Distinct().ToList();
            var devices = await db.Set<PushDevice>().AsNoTracking().Where(d => userIds.Contains(d.UserId)).ToListAsync();
            if (devices.Count == 0) return;

            var vapid = new VapidDetails(_cfg.Subject, _cfg.PublicKey, _cfg.PrivateKey);
            var dead = new System.Collections.Concurrent.ConcurrentBag<Guid>();
            using var gate = new SemaphoreSlim(MaxParallel);

            var jobs = from m in messages
                       join d in devices on m.UserId equals d.UserId
                       select (m, d);

            await Task.WhenAll(jobs.Select(async j =>
            {
                await gate.WaitAsync();
                try
                {
                    var payload = JsonSerializer.Serialize(new { title = j.m.Title, body = j.m.Body, url = j.m.Url });
                    await _client.SendNotificationAsync(new WebPush.PushSubscription(j.d.Endpoint, j.d.P256dh, j.d.Auth), payload, vapid);
                }
                catch (WebPushException ex) when (ex.StatusCode is HttpStatusCode.Gone or HttpStatusCode.NotFound)
                {
                    dead.Add(j.d.Id); // the person removed the permission or uninstalled the app
                }
                catch (Exception ex)
                {
                    _log.LogWarning(ex, "Push delivery failed");
                }
                finally { gate.Release(); }
            }));

            if (!dead.IsEmpty)
            {
                var ids = dead.Distinct().ToList();
                await db.Set<PushDevice>().Where(d => ids.Contains(d.Id)).ExecuteDeleteAsync();
            }
        }
        catch (Exception ex)
        {
            _log.LogWarning(ex, "Push batch failed");
        }
    }
}

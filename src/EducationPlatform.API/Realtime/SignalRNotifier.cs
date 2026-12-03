using EducationPlatform.Application.Realtime;
using Microsoft.AspNetCore.SignalR;

namespace EducationPlatform.API.Realtime;

public sealed class SignalRNotifier : IRealtimeNotifier
{
    private readonly IHubContext<AppHub> _hub;
    public SignalRNotifier(IHubContext<AppHub> hub) => _hub = hub;

    public async Task PushAsync(IReadOnlyCollection<RealtimePush> pushes, CancellationToken ct = default)
    {
        foreach (var p in pushes)
        {
            IClientProxy? target = p.UserId.HasValue
                ? _hub.Clients.User(p.UserId.Value.ToString())
                : p.Role is null ? null : _hub.Clients.Group(AppHub.RoleGroup(p.Role));
            if (target is null) continue;
            await target.SendAsync("invalidate", p.Topics, p.Toast, ct);
        }
    }
}

using EducationPlatform.Application.Realtime;

namespace EducationPlatform.Infrastructure.Realtime;

/// Default used by tests / tools that don't host SignalR. The API replaces it with the real one.
public sealed class NullRealtimeNotifier : IRealtimeNotifier
{
    public Task PushAsync(IReadOnlyCollection<RealtimePush> pushes, CancellationToken ct = default) => Task.CompletedTask;
}

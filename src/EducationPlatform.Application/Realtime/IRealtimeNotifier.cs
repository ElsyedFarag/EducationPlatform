namespace EducationPlatform.Application.Realtime;

/// Short text the browser shows as a toast. Never carries private content (no message bodies).
public record RealtimeToast(string Title, string? LinkPath);

/// One push: either to a single user or to everyone in a role, saying which "topics" changed.
/// The browser re-fetches whatever it is showing for those topics - the data itself never travels over the socket.
public record RealtimePush(Guid? UserId, string? Role, IReadOnlyCollection<string> Topics, RealtimeToast? Toast = null);

public interface IRealtimeNotifier
{
    Task PushAsync(IReadOnlyCollection<RealtimePush> pushes, CancellationToken ct = default);
}

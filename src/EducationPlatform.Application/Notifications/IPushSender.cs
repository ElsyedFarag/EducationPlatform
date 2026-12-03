namespace EducationPlatform.Application.Notifications;

public record PushMessage(Guid UserId, string Title, string? Body, string? Url);

/// Web Push to the phones and browsers a user has subscribed. Best effort and never blocks the caller:
/// messages are delivered in the background, and nothing happens when push is not configured.
public interface IPushSender
{
    bool IsConfigured { get; }
    string? PublicKey { get; }
    void Queue(IReadOnlyCollection<PushMessage> messages);
}

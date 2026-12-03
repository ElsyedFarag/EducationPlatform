using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Notifications;

/// Read side: always scoped to the calling user's own notifications.
public interface INotificationService
{
    Task<IReadOnlyList<NotificationDto>> ListAsync(Guid userId, bool unreadOnly, int take, CancellationToken ct = default);
    Task<int> UnreadCountAsync(Guid userId, CancellationToken ct = default);
    Task<ServiceResult> MarkReadAsync(Guid userId, Guid id, CancellationToken ct = default);
    Task<ServiceResult> MarkAllReadAsync(Guid userId, CancellationToken ct = default);
}

using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Notifications;

public record NotificationDto(
    Guid Id, NotificationType Type, string Title, string? Body, string? LinkPath,
    bool IsRead, DateTimeOffset CreatedAt);

public record UnreadCountDto(int Count);

using EducationPlatform.Domain.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Domain.Entities;

/// An in-app notification addressed to one user (teacher, student or parent).
public class Notification : BaseEntity
{
    public Guid UserId { get; set; }
    public NotificationType Type { get; set; }
    public string Title { get; set; } = default!;
    public string? Body { get; set; }
    /// Internal front-end route (e.g. "/student/assignments/…"); never an external URL.
    public string? LinkPath { get; set; }
    public bool IsRead { get; set; }
    public DateTimeOffset? ReadAt { get; set; }
}

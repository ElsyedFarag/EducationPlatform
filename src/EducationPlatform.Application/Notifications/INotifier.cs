using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Notifications;

/// Write side, called by other services after their own work has been saved.
/// Best effort: a failure here must never fail the business operation.
public interface INotifier
{
    Task NotifyTeacherAsync(NotificationType type, string title, string? body, string? link, CancellationToken ct = default);

    /// Students get <paramref name="studentLink"/>; each student's parents get the title prefixed with the
    /// child's name and a link to that child's page.
    Task NotifyStudentsAsync(IReadOnlyCollection<Guid> studentIds, NotificationType type, string title, string? body,
        string? studentLink, bool includeParents = true, CancellationToken ct = default);

    /// Everyone in a group (members) or a course (enrollments).
    Task NotifyAudienceAsync(Guid? groupId, Guid? courseId, NotificationType type, string title, string? body,
        string? studentLink, CancellationToken ct = default);
}

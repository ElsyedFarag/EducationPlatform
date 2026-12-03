using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Notifications;

/// The teacher's announcements: one message to all students, or to chosen groups, courses or a grade.
public interface IBroadcastService
{
    /// How many people would receive it; lets the teacher check the audience before sending.
    Task<ServiceResult<BroadcastPreviewDto>> PreviewAsync(BroadcastRequest req, CancellationToken ct = default);
    Task<ServiceResult<BroadcastResultDto>> SendAsync(BroadcastRequest req, CancellationToken ct = default);
}

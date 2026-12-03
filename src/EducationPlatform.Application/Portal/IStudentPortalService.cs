using EducationPlatform.Application.Common;
using EducationPlatform.Application.Courses;

namespace EducationPlatform.Application.Portal;

/// Everything a student can see. Every method takes the logged-in USER id and re-checks, on the server,
/// that the student is enrolled in a published course before returning anything.
public interface IStudentPortalService
{
    Task<ServiceResult<PortalProfileDto>> GetProfileAsync(Guid userId, CancellationToken ct = default);
    Task<ServiceResult<IReadOnlyList<PortalCourseDto>>> ListCoursesAsync(Guid userId, CancellationToken ct = default);
    Task<ServiceResult<PortalCourseDetailDto>> GetCourseAsync(Guid userId, Guid courseId, CancellationToken ct = default);
    Task<ServiceResult<PortalLessonDto>> GetLessonAsync(Guid userId, Guid lessonId, CancellationToken ct = default);
    Task<ServiceResult> SetCompletedAsync(Guid userId, Guid lessonId, bool completed, CancellationToken ct = default);
    Task<ServiceResult<AttachmentFile>> OpenAttachmentAsync(Guid userId, Guid attachmentId, bool download, CancellationToken ct = default);
}

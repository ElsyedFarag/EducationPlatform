using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.PublicSite;

/// What a visitor without an account may see: published courses the teacher marked Public, and nothing else.
public interface IPublicSiteService
{
    Task<RegistrationOptionsDto> RegistrationOptionsAsync(CancellationToken ct = default);
    Task<IReadOnlyList<PublicCourseDto>> ListCoursesAsync(CancellationToken ct = default);
    Task<ServiceResult<PublicCourseDetailDto>> GetCourseAsync(Guid id, CancellationToken ct = default);
    Task<ServiceResult<PublicLessonDto>> GetLessonAsync(Guid id, CancellationToken ct = default);
}

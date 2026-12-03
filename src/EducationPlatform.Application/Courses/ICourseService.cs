using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Courses;

public interface ICourseService
{
    Task<IReadOnlyList<CourseListItemDto>> ListAsync(Guid? gradeId, Guid? subjectId, bool? published, string? search, CancellationToken ct = default);
    Task<(IReadOnlyList<CourseListItemDto> Items, int Total)> PageAsync(Guid? gradeId, Guid? subjectId, bool? published, string? search, int page, int pageSize, CancellationToken ct = default);
    Task<CourseDetailDto?> GetAsync(Guid id, CancellationToken ct = default);
    Task<ServiceResult<CourseDetailDto>> CreateAsync(CourseRequest request, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<CourseDetailDto>> UpdateAsync(Guid id, CourseRequest request, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> SetPublishedAsync(Guid id, bool isPublished, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> DeleteAsync(Guid id, Guid actorId, CancellationToken ct = default);

    Task<ServiceResult<ModuleDto>> CreateModuleAsync(Guid courseId, ModuleRequest request, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<ModuleDto>> UpdateModuleAsync(Guid moduleId, ModuleRequest request, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> DeleteModuleAsync(Guid moduleId, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> ReorderModulesAsync(Guid courseId, IReadOnlyList<Guid> orderedIds, Guid actorId, CancellationToken ct = default);

    Task<IReadOnlyList<EnrolledStudentDto>> ListStudentsAsync(Guid courseId, CancellationToken ct = default);
    Task<ServiceResult> EnrollStudentsAsync(Guid courseId, IReadOnlyCollection<Guid> studentIds, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> EnrollGroupAsync(Guid courseId, Guid groupId, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> UnenrollAsync(Guid courseId, Guid studentId, Guid actorId, CancellationToken ct = default);
}

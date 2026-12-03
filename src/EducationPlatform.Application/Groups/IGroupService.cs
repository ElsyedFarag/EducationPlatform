using EducationPlatform.Application.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Groups;

public interface IGroupService
{
    Task<IReadOnlyList<GroupListItemDto>> ListAsync(Guid? gradeId, Guid? subjectId, GroupStatus? status, string? search, CancellationToken ct = default);
    /// One page of the same list plus the total number of matches (for the pager).
    Task<(IReadOnlyList<GroupListItemDto> Items, int Total)> PageAsync(
        Guid? gradeId, Guid? subjectId, GroupStatus? status, string? search, int page, int pageSize, CancellationToken ct = default);
    Task<GroupDetailDto?> GetAsync(Guid id, CancellationToken ct = default);
    Task<ServiceResult<GroupDetailDto>> CreateAsync(GroupRequest request, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<GroupDetailDto>> UpdateAsync(Guid id, GroupRequest request, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> DeleteAsync(Guid id, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> AddStudentsAsync(Guid groupId, IReadOnlyCollection<Guid> studentIds, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> RemoveStudentAsync(Guid groupId, Guid studentId, Guid actorId, CancellationToken ct = default);
}

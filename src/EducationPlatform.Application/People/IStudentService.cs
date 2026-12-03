using EducationPlatform.Application.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.People;

public interface IStudentService
{
    Task<IReadOnlyList<StudentListItemDto>> ListAsync(string? search, Guid? gradeId, AccountStatus? status, CancellationToken ct = default);
    /// <summary>One page of the same list plus the total number of matches (for the pager).</summary>
    Task<(IReadOnlyList<StudentListItemDto> Items, int Total)> PageAsync(string? search, Guid? gradeId, AccountStatus? status, int page, int pageSize, CancellationToken ct = default);
    Task<StudentDetailDto?> GetAsync(Guid id, CancellationToken ct = default);
    Task<ServiceResult<StudentDetailDto>> CreateAsync(CreateStudentRequest request, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<StudentDetailDto>> UpdateAsync(Guid id, UpdateStudentRequest request, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> LinkParentAsync(Guid studentId, Guid parentId, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> UnlinkParentAsync(Guid studentId, Guid parentId, Guid actorId, CancellationToken ct = default);
}

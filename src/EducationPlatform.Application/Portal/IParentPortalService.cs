using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Portal;

/// Read-only view for a parent. Every method takes the logged-in USER id and only ever returns
/// children that are linked to that parent (business rule #6).
public interface IParentPortalService
{
    Task<ServiceResult<IReadOnlyList<ChildSummaryDto>>> ListChildrenAsync(Guid userId, CancellationToken ct = default);
    Task<ServiceResult<ChildDetailDto>> GetChildAsync(Guid userId, Guid studentId, CancellationToken ct = default);
}

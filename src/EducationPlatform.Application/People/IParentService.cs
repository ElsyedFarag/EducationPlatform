using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.People;

public interface IParentService
{
    Task<IReadOnlyList<ParentDto>> ListAsync(CancellationToken ct = default);
    Task<(IReadOnlyList<ParentDto> Items, int Total)> PageAsync(int page, int pageSize, CancellationToken ct = default);
    Task<ServiceResult<ParentDto>> CreateAsync(CreateParentRequest request, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<ParentDto>> UpdateAsync(Guid id, UpdateParentRequest request, Guid actorId, CancellationToken ct = default);
}

using EducationPlatform.Application.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Registrations;

public interface IRegistrationService
{
    Task<IReadOnlyList<RegistrationDto>> ListAsync(AccountStatus? status, CancellationToken ct = default);
    Task<ServiceResult> ApproveAsync(Guid userId, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> RejectAsync(Guid userId, Guid actorId, string? reason, CancellationToken ct = default);
    Task<ServiceResult> SuspendAsync(Guid userId, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> ReactivateAsync(Guid userId, Guid actorId, CancellationToken ct = default);
}

using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Auth;

/// Teacher-side account maintenance for students and parents (there is no e-mail based reset).
public interface IAccountService
{
    Task<ServiceResult> ResetStudentPasswordAsync(Guid studentId, string newPassword, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> ResetParentPasswordAsync(Guid parentId, string newPassword, Guid actorId, CancellationToken ct = default);
}

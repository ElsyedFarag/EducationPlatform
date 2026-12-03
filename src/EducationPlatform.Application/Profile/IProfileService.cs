using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Profile;

/// Every method works on the calling user's own account only; no id comes from the client.
public interface IProfileService
{
    Task<ServiceResult<MyProfileDto>> GetAsync(Guid userId, CancellationToken ct = default);
    Task<ServiceResult<MyProfileDto>> UpdateAsync(Guid userId, UpdateMyProfileRequest req, CancellationToken ct = default);
    Task<ServiceResult<MyProfileDto>> SetPhotoAsync(Guid userId, Stream content, long length, CancellationToken ct = default);
    Task<ServiceResult<MyProfileDto>> RemovePhotoAsync(Guid userId, CancellationToken ct = default);
    Task<(Stream Content, string ContentType)?> OpenPhotoAsync(Guid userId, CancellationToken ct = default);
}

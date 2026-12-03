using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Settings;

public interface ISettingsService
{
    Task<PlatformSettingsDto> GetAsync(CancellationToken ct = default);
    Task<ServiceResult<PlatformSettingsDto>> UpdateAsync(UpdatePlatformSettingsRequest request, Guid actorId, CancellationToken ct = default);

    // Home-page profile (edited by the teacher, read by everyone)
    Task<SiteProfileDto> GetPublicProfileAsync(CancellationToken ct = default);
    Task<SiteProfileEditDto> GetProfileForEditAsync(CancellationToken ct = default);
    Task<ServiceResult<SiteProfileEditDto>> UpdateProfileAsync(UpdateSiteProfileRequest request, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<SiteProfileEditDto>> SetPhotoAsync(Stream content, string fileName, long length, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<SiteProfileEditDto>> RemovePhotoAsync(Guid actorId, CancellationToken ct = default);
    /// Null when no photo has been uploaded.
    Task<(Stream Content, string ContentType)?> OpenPhotoAsync(CancellationToken ct = default);
}

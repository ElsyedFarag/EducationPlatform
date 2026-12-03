using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Honor;

public interface IHonorService
{
    // ---- teacher ----
    Task<IReadOnlyList<HonorAwardDto>> ListAsync(CancellationToken ct = default);
    /// Candidates computed from quiz and assignment scores and attendance in the last <paramref name="days"/> days.
    Task<IReadOnlyList<HonorSuggestionDto>> SuggestAsync(int days, CancellationToken ct = default);
    Task<ServiceResult<HonorAwardDto>> CreateAsync(HonorAwardRequest req, CancellationToken ct = default);
    Task<ServiceResult<HonorAwardDto>> UpdateAsync(Guid id, HonorAwardRequest req, CancellationToken ct = default);
    Task<ServiceResult> DeleteAsync(Guid id, CancellationToken ct = default);
    Task<ServiceResult> SetConsentAsync(Guid studentId, bool allow, CancellationToken ct = default);

    // ---- student / parent ----
    Task<IReadOnlyList<MyHonorDto>> ListMineAsync(Guid userId, CancellationToken ct = default);
    Task<ServiceResult<MyShowcaseDto>> GetOwnConsentAsync(Guid userId, CancellationToken ct = default);
    Task<ServiceResult<MyShowcaseDto>> SetOwnConsentAsync(Guid userId, bool allow, CancellationToken ct = default);
    Task<ServiceResult<MyShowcaseDto>> GetChildConsentAsync(Guid parentUserId, Guid studentId, CancellationToken ct = default);
    Task<ServiceResult<MyShowcaseDto>> SetChildConsentAsync(Guid parentUserId, Guid studentId, bool allow, CancellationToken ct = default);

    // ---- public ----
    Task<IReadOnlyList<PublicHonorDto>> ListPublicAsync(int take, CancellationToken ct = default);
    Task<(Stream Content, string ContentType)?> OpenPublicPhotoAsync(Guid awardId, CancellationToken ct = default);
}

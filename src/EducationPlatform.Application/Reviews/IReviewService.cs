using EducationPlatform.Application.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Reviews;

public interface IReviewService
{
    // ---- student / parent (their own review only) ----
    Task<ServiceResult<MyReviewDto?>> GetMineAsync(Guid userId, CancellationToken ct = default);
    Task<ServiceResult<MyReviewDto>> SaveMineAsync(Guid userId, MyReviewRequest req, CancellationToken ct = default);
    Task<ServiceResult> DeleteMineAsync(Guid userId, CancellationToken ct = default);

    // ---- teacher ----
    Task<IReadOnlyList<ReviewAdminDto>> ListAsync(ReviewStatus? status, CancellationToken ct = default);
    Task<ReviewAdminSummaryDto> AdminSummaryAsync(CancellationToken ct = default);
    Task<ServiceResult> SetStatusAsync(Guid id, ReviewStatus status, CancellationToken ct = default);
    Task<ServiceResult> ReplyAsync(Guid id, string? reply, CancellationToken ct = default);
    Task<ServiceResult> DeleteAsync(Guid id, CancellationToken ct = default);

    // ---- public ----
    Task<ReviewSummaryDto> PublicSummaryAsync(CancellationToken ct = default);
    Task<IReadOnlyList<PublicReviewDto>> ListPublicAsync(int? stars, int take, CancellationToken ct = default);
}

using EducationPlatform.Application.Assignments;
using EducationPlatform.Application.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Payments;

public interface IPaymentService
{
    Task<IReadOnlyList<PaymentDto>> ListAsync(PaymentStatus? status, Guid? groupId, Guid? courseId, Guid? studentId, string? month, CancellationToken ct = default);
    Task<(IReadOnlyList<PaymentDto> Items, int Total)> PageAsync(PaymentStatus? status, Guid? groupId, Guid? courseId, Guid? studentId, string? month, int page, int pageSize, CancellationToken ct = default);
    Task<PaymentSummaryDto> SummaryAsync(CancellationToken ct = default);
    Task<ServiceResult<PaymentDto>> GetAsync(Guid id, CancellationToken ct = default);
    Task<ServiceResult<PaymentDto>> ApproveAsync(Guid id, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<PaymentDto>> RejectAsync(Guid id, string reason, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<PaymentDto>> RecordManualAsync(ManualPaymentRequest req, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<FileContent>> OpenReceiptAsync(Guid id, CancellationToken ct = default);
    Task<ServiceResult<GroupPaymentReportDto>> GroupReportAsync(Guid groupId, string month, CancellationToken ct = default);
}

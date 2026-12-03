using EducationPlatform.Application.Assignments;
using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Payments;

/// Everything is keyed by the student's user id taken from the token, never from the request.
public interface IStudentPaymentService
{
    Task<ServiceResult<IReadOnlyList<StudentPaymentDto>>> ListAsync(Guid userId, CancellationToken ct = default);
    Task<ServiceResult<PaymentTargetsDto>> TargetsAsync(Guid userId, CancellationToken ct = default);
    Task<ServiceResult<StudentPaymentDto>> SubmitAsync(Guid userId, SubmitPaymentRequest req, NewFile receipt, CancellationToken ct = default);
    Task<ServiceResult> CancelAsync(Guid userId, Guid paymentId, CancellationToken ct = default);
    Task<ServiceResult<FileContent>> OpenReceiptAsync(Guid userId, Guid paymentId, CancellationToken ct = default);
}

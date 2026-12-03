using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Quizzes;

public interface IQuestionBankService
{
    Task<IReadOnlyList<BankQuestionDto>> ListAsync(Guid? subjectId, string? search, CancellationToken ct = default);
    Task<ServiceResult<BankQuestionDto>> CreateAsync(BankQuestionRequest req, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<BankQuestionDto>> UpdateAsync(Guid id, BankQuestionRequest req, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> DeleteAsync(Guid id, Guid actorId, CancellationToken ct = default);
    /// Copies an existing quiz question into the bank.
    Task<ServiceResult<BankQuestionDto>> SaveFromQuizQuestionAsync(Guid quizQuestionId, Guid? subjectId, Guid actorId, CancellationToken ct = default);
}

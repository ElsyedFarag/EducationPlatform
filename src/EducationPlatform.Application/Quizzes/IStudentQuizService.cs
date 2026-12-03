using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Quizzes;

/// Everything is keyed by the student's user id taken from the token, never from the request.
public interface IStudentQuizService
{
    Task<ServiceResult<IReadOnlyList<StudentQuizListItemDto>>> ListAsync(Guid userId, CancellationToken ct = default);
    Task<ServiceResult<StudentQuizDto>> GetAsync(Guid userId, Guid quizId, CancellationToken ct = default);
    Task<ServiceResult<TakeQuizDto>> StartAsync(Guid userId, Guid quizId, CancellationToken ct = default);
    Task<ServiceResult<AttemptResultDto>> SubmitAsync(Guid userId, Guid attemptId, SubmitQuizRequest req, CancellationToken ct = default);
    Task<ServiceResult<AttemptResultDto>> ResultAsync(Guid userId, Guid attemptId, CancellationToken ct = default);
}

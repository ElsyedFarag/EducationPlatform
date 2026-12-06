using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Quizzes;

public interface IQuizService
{
    Task<IReadOnlyList<QuizListItemDto>> ListAsync(Guid? groupId, Guid? courseId, CancellationToken ct = default);
    Task<ServiceResult<QuizDetailDto>> GetAsync(Guid id, CancellationToken ct = default);
    Task<ServiceResult<QuizDetailDto>> CreateAsync(QuizRequest req, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<QuizDetailDto>> UpdateAsync(Guid id, QuizRequest req, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> SetPublishedAsync(Guid id, bool isPublished, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> DeleteAsync(Guid id, Guid actorId, CancellationToken ct = default);

    Task<ServiceResult<QuizDetailDto>> AddQuestionAsync(Guid quizId, QuestionRequest req, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<QuizDetailDto>> AddQuestionsFromBankAsync(Guid quizId, IReadOnlyCollection<Guid> bankQuestionIds, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<QuizDetailDto>> UpdateQuestionAsync(Guid questionId, QuestionRequest req, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<QuizDetailDto>> DeleteQuestionAsync(Guid questionId, Guid actorId, CancellationToken ct = default);

    Task<ServiceResult<IReadOnlyList<AttemptResultDto>>> StudentAttemptsAsync(Guid quizId, Guid studentId, CancellationToken ct = default);
    /// Grades (or re-grades) the essay answers of a submitted attempt; the score is final once every essay is graded.
    Task<ServiceResult<AttemptResultDto>> GradeAttemptAsync(Guid attemptId, GradeAttemptRequest req, Guid actorId, CancellationToken ct = default);
}

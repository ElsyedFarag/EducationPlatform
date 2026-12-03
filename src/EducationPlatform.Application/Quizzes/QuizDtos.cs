using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Quizzes;

// ---------- teacher ----------
public record QuizListItemDto(
    Guid Id, string Title, Guid? GroupId, string? GroupName, Guid? CourseId, string? CourseTitle,
    DateTimeOffset? OpensAt, DateTimeOffset? ClosesAt, int? TimeLimitMinutes, int MaxAttempts, bool IsPublished,
    int QuestionsCount, decimal TotalPoints, int TotalStudents, int AttemptedCount);

public record QuizOptionDto(Guid Id, string Text, bool IsCorrect);
public record QuizQuestionDto(Guid Id, string Text, QuestionType Type, decimal Points, int SortOrder, IReadOnlyList<QuizOptionDto> Options);
public record QuizStudentRowDto(Guid StudentId, string StudentName, int AttemptsCount, decimal? BestScore, DateTimeOffset? LastSubmittedAt);

public record QuizDetailDto(
    Guid Id, string Title, string? Description, Guid? GroupId, string? GroupName, Guid? CourseId, string? CourseTitle,
    DateTimeOffset? OpensAt, DateTimeOffset? ClosesAt, int? TimeLimitMinutes, int MaxAttempts, bool ShowAnswers, bool IsPublished,
    decimal TotalPoints, bool HasAttempts,
    IReadOnlyList<QuizQuestionDto> Questions, IReadOnlyList<QuizStudentRowDto> Students);

/// Exactly one of GroupId / CourseId on create. The target cannot be changed afterwards.
public record QuizRequest(
    string Title, string? Description, Guid? GroupId, Guid? CourseId,
    DateTimeOffset? OpensAt, DateTimeOffset? ClosesAt, int? TimeLimitMinutes, int MaxAttempts, bool ShowAnswers, bool IsPublished);

public record OptionRequest(string Text, bool IsCorrect);
public record QuestionRequest(string Text, QuestionType Type, decimal Points, IReadOnlyList<OptionRequest> Options);

public record ReviewItemDto(
    Guid QuestionId, string Text, decimal Points, decimal Earned, Guid? SelectedOptionId, IReadOnlyList<QuizOptionDto> Options);

/// Items is null when the student is not allowed to see the answers.
public record AttemptResultDto(
    Guid AttemptId, int AttemptNumber, DateTimeOffset StartedAt, DateTimeOffset? SubmittedAt,
    decimal? Score, decimal MaxScore, bool TimedOut, IReadOnlyList<ReviewItemDto>? Items);

// ---------- student (also shown read-only to parents) ----------
public record StudentQuizListItemDto(
    Guid Id, string Title, string? SubjectOrCourse, DateTimeOffset? OpensAt, DateTimeOffset? ClosesAt,
    int? TimeLimitMinutes, int MaxAttempts, int AttemptsUsed, decimal? BestScore, decimal MaxScore, QuizStudentState State);

public record AttemptSummaryDto(Guid AttemptId, int AttemptNumber, DateTimeOffset? SubmittedAt, decimal? Score, decimal MaxScore, bool TimedOut);

public record StudentQuizDto(
    Guid Id, string Title, string? Description, string? SubjectOrCourse, DateTimeOffset? OpensAt, DateTimeOffset? ClosesAt,
    int? TimeLimitMinutes, int MaxAttempts, decimal MaxScore, bool ShowAnswers, QuizStudentState State,
    Guid? InProgressAttemptId, IReadOnlyList<AttemptSummaryDto> Attempts);

public record TakeOptionDto(Guid Id, string Text);
public record TakeQuestionDto(Guid Id, string Text, QuestionType Type, decimal Points, IReadOnlyList<TakeOptionDto> Options);
public record TakeQuizDto(Guid AttemptId, Guid QuizId, string Title, DateTimeOffset? DeadlineAt, IReadOnlyList<TakeQuestionDto> Questions);

public record SubmitAnswerRequest(Guid QuestionId, Guid? OptionId);
public record SubmitQuizRequest(IReadOnlyList<SubmitAnswerRequest> Answers);

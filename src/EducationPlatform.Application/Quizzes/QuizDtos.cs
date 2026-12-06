using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Quizzes;

// ---------- teacher ----------
/// TargetLabel: the group name, the course title, or "طلاب محددون (n)".
public record QuizListItemDto(
    Guid Id, string Title, Guid? GroupId, string? GroupName, Guid? CourseId, string? CourseTitle, string TargetLabel,
    Guid? LiveClassId, string? LiveClassLabel,
    DateTimeOffset? OpensAt, DateTimeOffset? ClosesAt, int? TimeLimitMinutes, int MaxAttempts, bool IsPublished,
    int QuestionsCount, decimal TotalPoints, int TotalStudents, int AttemptedCount, int PendingReviewCount);

public record QuizOptionDto(Guid Id, string Text, bool IsCorrect);
public record QuizQuestionDto(Guid Id, string Text, QuestionType Type, decimal Points, int SortOrder, IReadOnlyList<QuizOptionDto> Options);
public record QuizStudentRowDto(Guid StudentId, string StudentName, int AttemptsCount, decimal? BestScore, DateTimeOffset? LastSubmittedAt, int PendingReviewCount);
public record QuizTargetStudentDto(Guid Id, string FullName);

/// TargetStudents is filled only for a quiz aimed at hand-picked students (GroupId and CourseId both null).
public record QuizDetailDto(
    Guid Id, string Title, string? Description, Guid? GroupId, string? GroupName, Guid? CourseId, string? CourseTitle, string TargetLabel,
    Guid? LiveClassId, string? LiveClassLabel,
    DateTimeOffset? OpensAt, DateTimeOffset? ClosesAt, int? TimeLimitMinutes, int MaxAttempts, bool ShowAnswers, bool IsPublished,
    decimal TotalPoints, bool HasAttempts,
    IReadOnlyList<QuizQuestionDto> Questions, IReadOnlyList<QuizStudentRowDto> Students, IReadOnlyList<QuizTargetStudentDto> TargetStudents);

/// The target is one of: GroupId, CourseId, or StudentIds (hand-picked). With only LiveClassId given, the
/// students invited to that class become the audience. The kind of target cannot change after creation, but the
/// student list of a hand-picked quiz can (StudentIds null on update = keep it).
public record QuizRequest(
    string Title, string? Description, Guid? GroupId, Guid? CourseId,
    DateTimeOffset? OpensAt, DateTimeOffset? ClosesAt, int? TimeLimitMinutes, int MaxAttempts, bool ShowAnswers, bool IsPublished,
    IReadOnlyList<Guid>? StudentIds = null, Guid? LiveClassId = null);

public record OptionRequest(string Text, bool IsCorrect);
/// Essay questions take no options.
public record QuestionRequest(string Text, QuestionType Type, decimal Points, IReadOnlyList<OptionRequest> Options);

/// Earned is null for an essay answer not graded yet. TextAnswer / Feedback are for essay questions.
public record ReviewItemDto(
    Guid QuestionId, string Text, QuestionType Type, decimal Points, decimal? Earned, Guid? SelectedOptionId,
    IReadOnlyList<QuizOptionDto> Options, string? TextAnswer, string? Feedback);

/// Items is null when the student may not see the review (essay items are always shown to their author, as
/// they hold no answer key).
public record AttemptResultDto(
    Guid AttemptId, int AttemptNumber, DateTimeOffset StartedAt, DateTimeOffset? SubmittedAt,
    decimal? Score, decimal MaxScore, bool TimedOut, bool PendingReview, IReadOnlyList<ReviewItemDto>? Items);

public record EssayGradeRequest(Guid QuestionId, decimal Points, string? Feedback);
public record GradeAttemptRequest(IReadOnlyList<EssayGradeRequest> Grades);

// ---------- student (also shown read-only to parents) ----------
public record StudentQuizListItemDto(
    Guid Id, string Title, string? SubjectOrCourse, DateTimeOffset? OpensAt, DateTimeOffset? ClosesAt,
    int? TimeLimitMinutes, int MaxAttempts, int AttemptsUsed, decimal? BestScore, decimal MaxScore, QuizStudentState State,
    bool PendingReview);

public record AttemptSummaryDto(Guid AttemptId, int AttemptNumber, DateTimeOffset? SubmittedAt, decimal? Score, decimal MaxScore, bool TimedOut, bool PendingReview);

public record StudentQuizDto(
    Guid Id, string Title, string? Description, string? SubjectOrCourse, DateTimeOffset? OpensAt, DateTimeOffset? ClosesAt,
    int? TimeLimitMinutes, int MaxAttempts, decimal MaxScore, bool ShowAnswers, QuizStudentState State,
    Guid? InProgressAttemptId, IReadOnlyList<AttemptSummaryDto> Attempts);

public record TakeOptionDto(Guid Id, string Text);
public record TakeQuestionDto(Guid Id, string Text, QuestionType Type, decimal Points, IReadOnlyList<TakeOptionDto> Options);
public record TakeQuizDto(Guid AttemptId, Guid QuizId, string Title, DateTimeOffset? DeadlineAt, IReadOnlyList<TakeQuestionDto> Questions);

/// OptionId for choice questions, Text for essay questions.
public record SubmitAnswerRequest(Guid QuestionId, Guid? OptionId, string? Text = null);
public record SubmitQuizRequest(IReadOnlyList<SubmitAnswerRequest> Answers);

using EducationPlatform.Domain.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Domain.Entities;

/// Targets one of: a group, a course, or hand-picked students (<see cref="Students"/>, when both GroupId and
/// CourseId are null; enforced by a check constraint). Optionally linked to the live class it follows.
public class Quiz : BaseEntity
{
    public string Title { get; set; } = default!;
    public string? Description { get; set; }

    public Guid? GroupId { get; set; }
    public Group? Group { get; set; }
    public Guid? CourseId { get; set; }
    public Course? Course { get; set; }

    public Guid? LiveClassId { get; set; }
    public LiveClass? LiveClass { get; set; }

    public DateTimeOffset? OpensAt { get; set; }   // UTC
    public DateTimeOffset? ClosesAt { get; set; }  // UTC
    public int? TimeLimitMinutes { get; set; }
    public int MaxAttempts { get; set; } = 1;
    public bool ShowAnswers { get; set; }          // reveal correct answers to the student after submitting
    public bool IsPublished { get; set; }

    public ICollection<QuizQuestion> Questions { get; set; } = new List<QuizQuestion>();
    public ICollection<QuizStudent> Students { get; set; } = new List<QuizStudent>();
    public ICollection<QuizAttempt> Attempts { get; set; } = new List<QuizAttempt>();
}

/// The audience of a quiz aimed at specific students (unused for group / course quizzes).
public class QuizStudent
{
    public Guid QuizId { get; set; }
    public Quiz Quiz { get; set; } = default!;

    public Guid StudentId { get; set; }
    public Student Student { get; set; } = default!;
}

public class QuizQuestion : BaseEntity
{
    public Guid QuizId { get; set; }
    public Quiz Quiz { get; set; } = default!;

    public string Text { get; set; } = default!;
    public QuestionType Type { get; set; }
    public decimal Points { get; set; } = 1;
    public int SortOrder { get; set; }

    public ICollection<QuizOption> Options { get; set; } = new List<QuizOption>();
}

public class QuizOption : BaseEntity
{
    public Guid QuestionId { get; set; }
    public QuizQuestion Question { get; set; } = default!;

    public string Text { get; set; } = default!;
    public bool IsCorrect { get; set; }
    public int SortOrder { get; set; }
}

public class QuizAttempt : BaseEntity
{
    public Guid QuizId { get; set; }
    public Quiz Quiz { get; set; } = default!;

    public Guid StudentId { get; set; }
    public Student Student { get; set; } = default!;

    public int AttemptNumber { get; set; }
    public DateTimeOffset StartedAt { get; set; }
    public DateTimeOffset? DeadlineAt { get; set; }   // null = no time limit
    public DateTimeOffset? SubmittedAt { get; set; }  // null = still running

    public decimal? Score { get; set; }               // null while essay answers wait for the teacher
    public decimal MaxScore { get; set; }             // snapshot at start
    public bool TimedOut { get; set; }
    public bool PendingReview { get; set; }           // submitted with essay answers not graded yet

    public ICollection<QuizAnswer> Answers { get; set; } = new List<QuizAnswer>();
}

public class QuizAnswer
{
    public Guid AttemptId { get; set; }
    public QuizAttempt Attempt { get; set; } = default!;

    public Guid QuestionId { get; set; }
    public QuizQuestion Question { get; set; } = default!;

    public Guid? SelectedOptionId { get; set; }
    public QuizOption? SelectedOption { get; set; }

    // Essay questions only.
    public string? TextAnswer { get; set; }
    public decimal? AwardedPoints { get; set; }       // null = not graded yet
    public string? Feedback { get; set; }
}

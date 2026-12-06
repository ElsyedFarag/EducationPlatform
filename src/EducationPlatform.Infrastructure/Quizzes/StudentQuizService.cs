using EducationPlatform.Application.Common;
using EducationPlatform.Application.Notifications;
using EducationPlatform.Application.Quizzes;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Quizzes;

public class StudentQuizService : IStudentQuizService
{
    private static readonly TimeSpan Grace = TimeSpan.FromSeconds(60);
    private const string NotFoundMessage = "الاختبار غير موجود أو غير متاح لك";
    private const int MaxEssayLength = 5000;

    private readonly AppDbContext _db;
    private readonly TimeProvider _clock;
    private readonly INotifier _notify;

    public StudentQuizService(AppDbContext db, TimeProvider clock, INotifier notify)
    {
        _db = db; _clock = clock; _notify = notify;
    }

    public async Task<ServiceResult<IReadOnlyList<StudentQuizListItemDto>>> ListAsync(Guid userId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<IReadOnlyList<StudentQuizListItemDto>>.Fail(ErrorCodes.NotFound, "حساب الطالب غير موجود");
        await ExpireAsync(sid.Value, ct);

        var quizzes = await (await AccessibleAsync(sid.Value, ct))
            .Select(q => new
            {
                q.Id, q.Title, q.OpensAt, q.ClosesAt, q.TimeLimitMinutes, q.MaxAttempts,
                Label = q.Group != null ? q.Group.Subject.Name
                    : q.Course != null ? q.Course.Title
                    : q.LiveClass != null ? q.LiveClass.Subject.Name : null,
                Points = q.Questions.Select(x => (decimal?)x.Points).Sum() ?? 0m
            })
            .ToListAsync(ct);

        var ids = quizzes.Select(q => q.Id).ToList();
        var attempts = await _db.Set<QuizAttempt>().AsNoTracking()
            .Where(a => a.StudentId == sid && ids.Contains(a.QuizId))
            .Select(a => new { a.QuizId, a.SubmittedAt, a.Score, a.PendingReview })
            .ToListAsync(ct);

        var now = _clock.GetUtcNow();
        IReadOnlyList<StudentQuizListItemDto> list = quizzes.OrderBy(q => q.OpensAt ?? DateTimeOffset.MinValue).ThenBy(q => q.Title).Select(q =>
        {
            var mine = attempts.Where(a => a.QuizId == q.Id).ToList();
            var submitted = mine.Where(a => a.SubmittedAt != null).ToList();
            var state = StateOf(q.OpensAt, q.ClosesAt, q.MaxAttempts, mine.Count, mine.Any(a => a.SubmittedAt == null), now);
            return new StudentQuizListItemDto(q.Id, q.Title, q.Label, q.OpensAt, q.ClosesAt, q.TimeLimitMinutes, q.MaxAttempts,
                mine.Count, submitted.Max(a => a.Score), q.Points, state, submitted.Any(a => a.PendingReview));
        }).ToList();
        return ServiceResult<IReadOnlyList<StudentQuizListItemDto>>.Ok(list);
    }

    public async Task<ServiceResult<StudentQuizDto>> GetAsync(Guid userId, Guid quizId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<StudentQuizDto>.Fail(ErrorCodes.NotFound, NotFoundMessage);
        await ExpireAsync(sid.Value, ct);

        var q = await (await AccessibleAsync(sid.Value, ct)).Where(x => x.Id == quizId)
            .Select(x => new
            {
                x.Id, x.Title, x.Description, x.OpensAt, x.ClosesAt, x.TimeLimitMinutes, x.MaxAttempts, x.ShowAnswers,
                Label = x.Group != null ? x.Group.Subject.Name
                    : x.Course != null ? x.Course.Title
                    : x.LiveClass != null ? x.LiveClass.Subject.Name : null,
                Points = x.Questions.Select(y => (decimal?)y.Points).Sum() ?? 0m
            })
            .FirstOrDefaultAsync(ct);
        if (q is null) return ServiceResult<StudentQuizDto>.Fail(ErrorCodes.NotFound, NotFoundMessage);

        var mine = await _db.Set<QuizAttempt>().AsNoTracking()
            .Where(a => a.QuizId == quizId && a.StudentId == sid).OrderBy(a => a.AttemptNumber).ToListAsync(ct);
        var running = mine.FirstOrDefault(a => a.SubmittedAt == null);
        var state = StateOf(q.OpensAt, q.ClosesAt, q.MaxAttempts, mine.Count, running is not null, _clock.GetUtcNow());

        return ServiceResult<StudentQuizDto>.Ok(new StudentQuizDto(
            q.Id, q.Title, q.Description, q.Label, q.OpensAt, q.ClosesAt, q.TimeLimitMinutes, q.MaxAttempts, q.Points, q.ShowAnswers,
            state, running?.Id,
            mine.Where(a => a.SubmittedAt != null)
                .Select(a => new AttemptSummaryDto(a.Id, a.AttemptNumber, a.SubmittedAt, a.Score, a.MaxScore, a.TimedOut, a.PendingReview)).ToList()));
    }

    public async Task<ServiceResult<TakeQuizDto>> StartAsync(Guid userId, Guid quizId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null || !await (await AccessibleAsync(sid.Value, ct)).AnyAsync(x => x.Id == quizId, ct))
            return ServiceResult<TakeQuizDto>.Fail(ErrorCodes.NotFound, NotFoundMessage);
        await ExpireAsync(sid.Value, ct);

        var quiz = await _db.Set<Quiz>().AsNoTracking().AsSplitQuery()
            .Include(x => x.Questions).ThenInclude(x => x.Options)
            .FirstAsync(x => x.Id == quizId, ct);

        var attempts = await _db.Set<QuizAttempt>().Where(a => a.QuizId == quizId && a.StudentId == sid).ToListAsync(ct);
        var running = attempts.FirstOrDefault(a => a.SubmittedAt == null);
        if (running is not null) return ServiceResult<TakeQuizDto>.Ok(ToTake(quiz, running)); // resume

        var now = _clock.GetUtcNow();
        if (quiz.OpensAt is not null && now < quiz.OpensAt) return Fail("الاختبار لم يُفتح بعد");
        if (quiz.ClosesAt is not null && now > quiz.ClosesAt) return Fail("انتهى موعد الاختبار");
        if (attempts.Count >= quiz.MaxAttempts) return Fail("استنفدت كل محاولاتك في هذا الاختبار");
        if (quiz.Questions.Count == 0) return Fail("لا توجد أسئلة في هذا الاختبار");

        DateTimeOffset? deadline = quiz.TimeLimitMinutes is null ? null : now.AddMinutes(quiz.TimeLimitMinutes.Value);
        if (quiz.ClosesAt is not null && (deadline is null || quiz.ClosesAt < deadline)) deadline = quiz.ClosesAt;

        var attempt = new QuizAttempt
        {
            QuizId = quizId, StudentId = sid.Value, AttemptNumber = attempts.Count + 1,
            StartedAt = now, DeadlineAt = deadline, MaxScore = quiz.Questions.Sum(x => x.Points)
        };
        _db.Set<QuizAttempt>().Add(attempt);
        _db.AuditLogs.Add(new AuditLog
        {
            ActorUserId = userId, Action = "Quiz.Start", EntityType = "Quiz", EntityId = quizId.ToString(), Details = $"attempt {attempt.AttemptNumber}"
        });
        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            return Fail("تعذر بدء المحاولة، أعد المحاولة"); // e.g. a double-click created the same attempt number
        }
        return ServiceResult<TakeQuizDto>.Ok(ToTake(quiz, attempt));

        static ServiceResult<TakeQuizDto> Fail(string m) => ServiceResult<TakeQuizDto>.Fail(ErrorCodes.ValidationFailed, m);
    }

    public async Task<ServiceResult<AttemptResultDto>> SubmitAsync(Guid userId, Guid attemptId, SubmitQuizRequest req, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        var attempt = sid is null ? null : await _db.Set<QuizAttempt>().Include(a => a.Answers)
            .FirstOrDefaultAsync(a => a.Id == attemptId && a.StudentId == sid, ct);
        if (attempt is null) return ServiceResult<AttemptResultDto>.Fail(ErrorCodes.NotFound, "المحاولة غير موجودة");
        if (attempt.SubmittedAt is not null)
            return ServiceResult<AttemptResultDto>.Fail(ErrorCodes.InvalidTransition, "تم تسليم هذه المحاولة مسبقاً");

        var quiz = await _db.Set<Quiz>().AsNoTracking().AsSplitQuery()
            .Include(x => x.Questions).ThenInclude(x => x.Options)
            .FirstAsync(x => x.Id == attempt.QuizId, ct);

        var now = _clock.GetUtcNow();
        if (attempt.DeadlineAt is not null && now > attempt.DeadlineAt.Value + Grace)
        {
            // Too late: the attempt is closed with no score.
            attempt.SubmittedAt = attempt.DeadlineAt;
            attempt.Score = 0;
            attempt.TimedOut = true;
            await _db.SaveChangesAsync(ct);
            return ServiceResult<AttemptResultDto>.Ok(QuizReview.Build(attempt, quiz.Questions, quiz.ShowAnswers));
        }

        var byId = quiz.Questions.ToDictionary(x => x.Id);
        var chosen = new Dictionary<Guid, (Guid? OptionId, string? Text)>();
        foreach (var a in req.Answers ?? new List<SubmitAnswerRequest>())
        {
            if (!byId.TryGetValue(a.QuestionId, out var question))
                return ServiceResult<AttemptResultDto>.Fail(ErrorCodes.ValidationFailed, "إجابة لسؤال لا ينتمي لهذا الاختبار");
            if (question.Type == QuestionType.Essay)
            {
                var text = a.Text?.Trim();
                if (text is { Length: > MaxEssayLength })
                    return ServiceResult<AttemptResultDto>.Fail(ErrorCodes.ValidationFailed, $"الإجابة المقالية حدها {MaxEssayLength} حرف");
                chosen[a.QuestionId] = (null, string.IsNullOrEmpty(text) ? null : text);
                continue;
            }
            if (a.OptionId is not null && question.Options.All(o => o.Id != a.OptionId))
                return ServiceResult<AttemptResultDto>.Fail(ErrorCodes.ValidationFailed, "اختيار غير صحيح لأحد الأسئلة");
            chosen[a.QuestionId] = (a.OptionId, null);
        }

        foreach (var (qid, (optId, text)) in chosen)
        {
            if (optId is null && text is null) continue;
            attempt.Answers.Add(new QuizAnswer { AttemptId = attempt.Id, QuestionId = qid, SelectedOptionId = optId, TextAnswer = text });
        }

        attempt.SubmittedAt = now;
        QuizReview.Score(attempt, quiz.Questions);
        _db.AuditLogs.Add(new AuditLog
        {
            ActorUserId = userId, Action = "Quiz.Submit", EntityType = "Quiz", EntityId = attempt.QuizId.ToString(),
            Details = attempt.PendingReview ? "pending review" : $"{attempt.Score}/{attempt.MaxScore}"
        });
        await _db.SaveChangesAsync(ct);

        if (attempt.PendingReview)
        {
            var name = await _db.Students.Where(s => s.Id == sid).Select(s => s.FullName).FirstAsync(ct);
            await _notify.NotifyTeacherAsync(NotificationType.QuizNeedsGrading, $"إجابات مقالية بانتظار التصحيح: {quiz.Title}",
                name, $"/admin/quizzes/{quiz.Id}", ct);
        }
        return ServiceResult<AttemptResultDto>.Ok(QuizReview.Build(attempt, quiz.Questions, quiz.ShowAnswers));
    }

    public async Task<ServiceResult<AttemptResultDto>> ResultAsync(Guid userId, Guid attemptId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<AttemptResultDto>.Fail(ErrorCodes.NotFound, "المحاولة غير موجودة");
        await ExpireAsync(sid.Value, ct);

        var attempt = await _db.Set<QuizAttempt>().AsNoTracking().Include(a => a.Answers)
            .FirstOrDefaultAsync(a => a.Id == attemptId && a.StudentId == sid && a.SubmittedAt != null, ct);
        if (attempt is null) return ServiceResult<AttemptResultDto>.Fail(ErrorCodes.NotFound, "المحاولة غير موجودة");

        var quiz = await _db.Set<Quiz>().AsNoTracking().AsSplitQuery()
            .Include(x => x.Questions).ThenInclude(x => x.Options)
            .FirstAsync(x => x.Id == attempt.QuizId, ct);
        return ServiceResult<AttemptResultDto>.Ok(QuizReview.Build(attempt, quiz.Questions, quiz.ShowAnswers));
    }

    // ---------------- helpers ----------------
    private static QuizStudentState StateOf(DateTimeOffset? opensAt, DateTimeOffset? closesAt, int maxAttempts, int attemptsUsed, bool running, DateTimeOffset now)
    {
        if (running) return QuizStudentState.InProgress;
        if (attemptsUsed >= maxAttempts) return QuizStudentState.Done;
        if (closesAt is not null && now > closesAt) return attemptsUsed > 0 ? QuizStudentState.Done : QuizStudentState.Closed;
        if (opensAt is not null && now < opensAt) return QuizStudentState.Upcoming;
        return QuizStudentState.Open;
    }

    // Questions are served without the correct-answer flags.
    private static TakeQuizDto ToTake(Quiz quiz, QuizAttempt a) => new(
        a.Id, quiz.Id, quiz.Title, a.DeadlineAt,
        quiz.Questions.OrderBy(q => q.SortOrder).Select(q => new TakeQuestionDto(
            q.Id, q.Text, q.Type, q.Points,
            q.Options.OrderBy(o => o.SortOrder).Select(o => new TakeOptionDto(o.Id, o.Text)).ToList())).ToList());

    /// Attempts left running past their deadline (plus grace) are closed with a zero score.
    private async Task ExpireAsync(Guid studentId, CancellationToken ct)
    {
        var limit = _clock.GetUtcNow() - Grace;
        var stale = await _db.Set<QuizAttempt>()
            .Where(a => a.StudentId == studentId && a.SubmittedAt == null && a.DeadlineAt != null && a.DeadlineAt < limit)
            .ToListAsync(ct);
        if (stale.Count == 0) return;

        foreach (var a in stale)
        {
            a.SubmittedAt = a.DeadlineAt;
            a.Score = 0;
            a.TimedOut = true;
        }
        await _db.SaveChangesAsync(ct);
    }

    private Task<Guid?> StudentIdAsync(Guid userId, CancellationToken ct) =>
        _db.Students.AsNoTracking().Where(s => s.UserId == userId).Select(s => (Guid?)s.Id).FirstOrDefaultAsync(ct);

    /// Published quizzes for the student's groups, for published courses the student is enrolled in, or aimed at
    /// the student by name.
    private async Task<IQueryable<Quiz>> AccessibleAsync(Guid studentId, CancellationToken ct)
    {
        var groupIds = await _db.Set<GroupStudent>().AsNoTracking()
            .Where(g => g.StudentId == studentId).Select(g => g.GroupId).ToListAsync(ct);
        var courseIds = await _db.Set<Enrollment>().AsNoTracking()
            .Where(e => e.StudentId == studentId && e.Course.IsPublished).Select(e => e.CourseId).ToListAsync(ct);

        return _db.Set<Quiz>().AsNoTracking().Where(q => q.IsPublished && (
            (q.GroupId != null && groupIds.Contains(q.GroupId.Value)) ||
            (q.CourseId != null && courseIds.Contains(q.CourseId.Value)) ||
            (q.GroupId == null && q.CourseId == null && q.Students.Any(s => s.StudentId == studentId))));
    }
}

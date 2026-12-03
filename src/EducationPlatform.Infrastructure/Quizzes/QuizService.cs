using EducationPlatform.Application.Notifications;
using EducationPlatform.Application.Common;
using EducationPlatform.Application.Quizzes;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Quizzes;

public class QuizService : IQuizService
{
    internal const string LockedMessage = "لا يمكن تعديل الأسئلة بعد أن بدأ الطلاب في الحل";

    private readonly AppDbContext _db;
    private readonly INotifier _notify;
    public QuizService(AppDbContext db, INotifier notify) { _db = db; _notify = notify; }

    private Task NotifyPublishedAsync(Quiz q, CancellationToken ct) =>
        _notify.NotifyAudienceAsync(q.GroupId, q.CourseId, NotificationType.QuizPublished,
            "اختبار جديد: " + q.Title, null, $"/student/quizzes/{q.Id}", ct);

    // ---------------- quizzes ----------------
    public async Task<IReadOnlyList<QuizListItemDto>> ListAsync(Guid? groupId, Guid? courseId, CancellationToken ct = default)
    {
        var q = _db.Set<Quiz>().AsNoTracking().AsQueryable();
        if (groupId is not null) q = q.Where(x => x.GroupId == groupId);
        if (courseId is not null) q = q.Where(x => x.CourseId == courseId);

        var rows = await q.OrderByDescending(x => x.CreatedAt)
            .Select(x => new
            {
                x.Id, x.Title, x.GroupId, GroupName = x.Group == null ? null : x.Group.Name,
                x.CourseId, CourseTitle = x.Course == null ? null : x.Course.Title,
                x.OpensAt, x.ClosesAt, x.TimeLimitMinutes, x.MaxAttempts, x.IsPublished,
                QuestionsCount = x.Questions.Count,
                Points = x.Questions.Select(qq => (decimal?)qq.Points).Sum() ?? 0m
            })
            .ToListAsync(ct);

        var ids = rows.Select(r => r.Id).ToList();
        var attempted = await _db.Set<QuizAttempt>().AsNoTracking()
            .Where(a => ids.Contains(a.QuizId) && a.SubmittedAt != null)
            .Select(a => new { a.QuizId, a.StudentId })
            .ToListAsync(ct);

        var result = new List<QuizListItemDto>();
        foreach (var r in rows)
        {
            var audience = await AudienceIdsAsync(r.GroupId, r.CourseId, ct);
            var who = attempted.Where(a => a.QuizId == r.Id).Select(a => a.StudentId).Distinct().ToList();
            audience.UnionWith(who);
            result.Add(new QuizListItemDto(r.Id, r.Title, r.GroupId, r.GroupName, r.CourseId, r.CourseTitle,
                r.OpensAt, r.ClosesAt, r.TimeLimitMinutes, r.MaxAttempts, r.IsPublished,
                r.QuestionsCount, r.Points, audience.Count, who.Count));
        }
        return result;
    }

    public async Task<ServiceResult<QuizDetailDto>> GetAsync(Guid id, CancellationToken ct = default)
    {
        var dto = await LoadAsync(id, ct);
        return dto is null ? ServiceResult<QuizDetailDto>.Fail(ErrorCodes.NotFound, "الاختبار غير موجود") : ServiceResult<QuizDetailDto>.Ok(dto);
    }

    public async Task<ServiceResult<QuizDetailDto>> CreateAsync(QuizRequest req, Guid actorId, CancellationToken ct = default)
    {
        var bad = Validate(req);
        if (bad is null && req.IsPublished) bad = "أضف أسئلة أولاً ثم انشر الاختبار";
        if (bad is not null) return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.ValidationFailed, bad);

        if (req.GroupId is not null && !await _db.Set<Group>().AnyAsync(g => g.Id == req.GroupId, ct))
            return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.NotFound, "المجموعة غير موجودة");
        if (req.CourseId is not null && !await _db.Set<Course>().AnyAsync(c => c.Id == req.CourseId, ct))
            return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.NotFound, "الكورس غير موجود");

        var quiz = new Quiz { GroupId = req.GroupId, CourseId = req.CourseId };
        Apply(quiz, req);
        _db.Set<Quiz>().Add(quiz);
        _db.AuditLogs.Add(Audit(actorId, "Quiz.Create", quiz.Id, quiz.Title));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<QuizDetailDto>.Ok((await LoadAsync(quiz.Id, ct))!);
    }

    public async Task<ServiceResult<QuizDetailDto>> UpdateAsync(Guid id, QuizRequest req, Guid actorId, CancellationToken ct = default)
    {
        var quiz = await _db.Set<Quiz>().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (quiz is null) return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.NotFound, "الاختبار غير موجود");

        var bad = Validate(req with { GroupId = quiz.GroupId, CourseId = quiz.CourseId });
        if (bad is null && req.IsPublished && !await _db.Set<QuizQuestion>().AnyAsync(x => x.QuizId == id, ct))
            bad = "أضف أسئلة أولاً ثم انشر الاختبار";
        if (bad is not null) return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.ValidationFailed, bad);

        var wasPublished = quiz.IsPublished;
        Apply(quiz, req);
        _db.AuditLogs.Add(Audit(actorId, "Quiz.Update", id, quiz.Title));
        await _db.SaveChangesAsync(ct);
        if (!wasPublished && quiz.IsPublished) await NotifyPublishedAsync(quiz, ct);
        return ServiceResult<QuizDetailDto>.Ok((await LoadAsync(id, ct))!);
    }

    public async Task<ServiceResult> SetPublishedAsync(Guid id, bool isPublished, Guid actorId, CancellationToken ct = default)
    {
        var quiz = await _db.Set<Quiz>().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (quiz is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الاختبار غير موجود");
        if (isPublished && !await _db.Set<QuizQuestion>().AnyAsync(x => x.QuizId == id, ct))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "أضف أسئلة أولاً ثم انشر الاختبار");

        var wasPublished = quiz.IsPublished;
        quiz.IsPublished = isPublished;
        _db.AuditLogs.Add(Audit(actorId, isPublished ? "Quiz.Publish" : "Quiz.Unpublish", id, quiz.Title));
        await _db.SaveChangesAsync(ct);
        if (!wasPublished && isPublished) await NotifyPublishedAsync(quiz, ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> DeleteAsync(Guid id, Guid actorId, CancellationToken ct = default)
    {
        var quiz = await _db.Set<Quiz>().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (quiz is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الاختبار غير موجود");

        // Answers point at questions/options with NoAction, so they go first; the rest cascades.
        await _db.Set<QuizAnswer>().Where(a => a.Attempt.QuizId == id).ExecuteDeleteAsync(ct);
        _db.Set<Quiz>().Remove(quiz);
        _db.AuditLogs.Add(Audit(actorId, "Quiz.Delete", id, quiz.Title));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    // ---------------- questions ----------------
    public async Task<ServiceResult<QuizDetailDto>> AddQuestionAsync(Guid quizId, QuestionRequest req, Guid actorId, CancellationToken ct = default)
    {
        if (!await _db.Set<Quiz>().AnyAsync(x => x.Id == quizId, ct))
            return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.NotFound, "الاختبار غير موجود");
        if (await _db.Set<QuizAttempt>().AnyAsync(a => a.QuizId == quizId, ct))
            return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.InvalidTransition, LockedMessage);

        var bad = ValidateQuestion(req);
        if (bad is not null) return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.ValidationFailed, bad);

        var next = (await _db.Set<QuizQuestion>().Where(x => x.QuizId == quizId).MaxAsync(x => (int?)x.SortOrder, ct) ?? 0) + 1;
        var question = new QuizQuestion { QuizId = quizId, SortOrder = next };
        ApplyQuestion(question, req);
        _db.Set<QuizQuestion>().Add(question);
        _db.AuditLogs.Add(Audit(actorId, "Quiz.AddQuestion", quizId, question.Text));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<QuizDetailDto>.Ok((await LoadAsync(quizId, ct))!);
    }

    public async Task<ServiceResult<QuizDetailDto>> AddQuestionsFromBankAsync(Guid quizId, IReadOnlyCollection<Guid> bankQuestionIds, Guid actorId, CancellationToken ct = default)
    {
        var ids = bankQuestionIds.Distinct().ToList();
        if (ids.Count == 0) return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.ValidationFailed, "اختر سؤالاً واحداً على الأقل");
        if (!await _db.Set<Quiz>().AnyAsync(x => x.Id == quizId, ct))
            return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.NotFound, "الاختبار غير موجود");
        if (await _db.Set<QuizAttempt>().AnyAsync(a => a.QuizId == quizId, ct))
            return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.InvalidTransition, LockedMessage);

        var source = await _db.Set<BankQuestion>().Include(x => x.Options).Where(x => ids.Contains(x.Id)).ToListAsync(ct);
        if (source.Count != ids.Count) return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.ValidationFailed, "بعض الأسئلة المحددة لم تعد موجودة في البنك");

        var next = await _db.Set<QuizQuestion>().Where(x => x.QuizId == quizId).MaxAsync(x => (int?)x.SortOrder, ct) ?? 0;
        // Keep the order the teacher picked them in.
        foreach (var id in ids)
        {
            var s = source.First(x => x.Id == id);
            var q = new QuizQuestion { QuizId = quizId, SortOrder = ++next, Text = s.Text, Type = s.Type, Points = s.Points };
            foreach (var o in s.Options.OrderBy(o => o.SortOrder))
                q.Options.Add(new QuizOption { Text = o.Text, IsCorrect = o.IsCorrect, SortOrder = o.SortOrder });
            _db.Set<QuizQuestion>().Add(q);
        }
        _db.AuditLogs.Add(Audit(actorId, "Quiz.AddFromBank", quizId, $"{ids.Count} questions"));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<QuizDetailDto>.Ok((await LoadAsync(quizId, ct))!);
    }

    public async Task<ServiceResult<QuizDetailDto>> UpdateQuestionAsync(Guid questionId, QuestionRequest req, Guid actorId, CancellationToken ct = default)
    {
        var question = await _db.Set<QuizQuestion>().Include(x => x.Options).FirstOrDefaultAsync(x => x.Id == questionId, ct);
        if (question is null) return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.NotFound, "السؤال غير موجود");
        if (await _db.Set<QuizAttempt>().AnyAsync(a => a.QuizId == question.QuizId, ct))
            return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.InvalidTransition, LockedMessage);

        var bad = ValidateQuestion(req);
        if (bad is not null) return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.ValidationFailed, bad);

        _db.Set<QuizOption>().RemoveRange(question.Options);
        question.Options = new List<QuizOption>();
        ApplyQuestion(question, req);
        _db.AuditLogs.Add(Audit(actorId, "Quiz.UpdateQuestion", question.QuizId, question.Text));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<QuizDetailDto>.Ok((await LoadAsync(question.QuizId, ct))!);
    }

    public async Task<ServiceResult<QuizDetailDto>> DeleteQuestionAsync(Guid questionId, Guid actorId, CancellationToken ct = default)
    {
        var question = await _db.Set<QuizQuestion>().FirstOrDefaultAsync(x => x.Id == questionId, ct);
        if (question is null) return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.NotFound, "السؤال غير موجود");
        if (await _db.Set<QuizAttempt>().AnyAsync(a => a.QuizId == question.QuizId, ct))
            return ServiceResult<QuizDetailDto>.Fail(ErrorCodes.InvalidTransition, LockedMessage);

        var quizId = question.QuizId;
        _db.Set<QuizQuestion>().Remove(question);
        _db.AuditLogs.Add(Audit(actorId, "Quiz.DeleteQuestion", quizId, question.Text));
        await _db.SaveChangesAsync(ct);

        // A published quiz must keep at least one question.
        if (!await _db.Set<QuizQuestion>().AnyAsync(x => x.QuizId == quizId, ct))
        {
            var quiz = await _db.Set<Quiz>().FirstAsync(x => x.Id == quizId, ct);
            if (quiz.IsPublished) { quiz.IsPublished = false; await _db.SaveChangesAsync(ct); }
        }
        return ServiceResult<QuizDetailDto>.Ok((await LoadAsync(quizId, ct))!);
    }

    // ---------------- results ----------------
    public async Task<ServiceResult<IReadOnlyList<AttemptResultDto>>> StudentAttemptsAsync(Guid quizId, Guid studentId, CancellationToken ct = default)
    {
        if (!await _db.Set<Quiz>().AnyAsync(x => x.Id == quizId, ct))
            return ServiceResult<IReadOnlyList<AttemptResultDto>>.Fail(ErrorCodes.NotFound, "الاختبار غير موجود");

        var questions = await _db.Set<QuizQuestion>().AsNoTracking().Include(x => x.Options)
            .Where(x => x.QuizId == quizId).ToListAsync(ct);
        var attempts = await _db.Set<QuizAttempt>().AsNoTracking().Include(a => a.Answers)
            .Where(a => a.QuizId == quizId && a.StudentId == studentId && a.SubmittedAt != null)
            .OrderBy(a => a.AttemptNumber).ToListAsync(ct);

        // The teacher always sees the full review, whatever ShowAnswers says for students.
        IReadOnlyList<AttemptResultDto> list = attempts.Select(a => QuizReview.Build(a, questions, includeItems: true)).ToList();
        return ServiceResult<IReadOnlyList<AttemptResultDto>>.Ok(list);
    }

    // ---------------- helpers ----------------
    private static string? Validate(QuizRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Title)) return "أدخل عنوان الاختبار";
        if (r.Title.Trim().Length > 200) return "العنوان طويل جداً";
        if (r.Description is { Length: > 2000 }) return "الوصف طويل جداً";
        if ((r.GroupId is null) == (r.CourseId is null)) return "اختر مجموعة أو كورساً (واحداً فقط)";
        if (r.MaxAttempts < 1 || r.MaxAttempts > 10) return "عدد المحاولات بين 1 و 10";
        if (r.TimeLimitMinutes is < 1 or > 300) return "مدة الاختبار بين 1 و 300 دقيقة";
        if (r.OpensAt is not null && r.ClosesAt is not null && r.ClosesAt <= r.OpensAt) return "موعد الإغلاق يجب أن يكون بعد موعد الفتح";
        return null;
    }

    private static void Apply(Quiz q, QuizRequest r)
    {
        q.Title = r.Title.Trim();
        q.Description = string.IsNullOrWhiteSpace(r.Description) ? null : r.Description.Trim();
        q.OpensAt = r.OpensAt?.ToUniversalTime();
        q.ClosesAt = r.ClosesAt?.ToUniversalTime();
        q.TimeLimitMinutes = r.TimeLimitMinutes;
        q.MaxAttempts = r.MaxAttempts;
        q.ShowAnswers = r.ShowAnswers;
        q.IsPublished = r.IsPublished;
    }

    internal static string? ValidateQuestion(QuestionRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Text)) return "اكتب نص السؤال";
        if (r.Text.Trim().Length > 1000) return "نص السؤال طويل جداً";
        if (r.Points < 0.5m || r.Points > 100) return "درجة السؤال بين 0.5 و 100";
        var opts = r.Options ?? new List<OptionRequest>();
        if (opts.Any(o => string.IsNullOrWhiteSpace(o.Text) || o.Text.Trim().Length > 300)) return "كل اختيار يجب أن يكون نصاً غير فارغ (حتى 300 حرف)";
        if (r.Type == QuestionType.TrueFalse && opts.Count != 2) return "سؤال صح/خطأ له اختياران فقط";
        if (r.Type == QuestionType.MultipleChoice && (opts.Count < 2 || opts.Count > 6)) return "سؤال الاختيار من متعدد له من 2 إلى 6 اختيارات";
        if (opts.Count(o => o.IsCorrect) != 1) return "حدّد إجابة صحيحة واحدة بالضبط";
        return null;
    }

    private static void ApplyQuestion(QuizQuestion q, QuestionRequest r)
    {
        q.Text = r.Text.Trim();
        q.Type = r.Type;
        q.Points = Math.Round(r.Points, 2);
        var i = 0;
        foreach (var o in r.Options)
            q.Options.Add(new QuizOption { Text = o.Text.Trim(), IsCorrect = o.IsCorrect, SortOrder = ++i });
    }

    private async Task<HashSet<Guid>> AudienceIdsAsync(Guid? groupId, Guid? courseId, CancellationToken ct)
    {
        List<Guid> ids = groupId is not null
            ? await _db.Set<GroupStudent>().AsNoTracking().Where(g => g.GroupId == groupId).Select(g => g.StudentId).ToListAsync(ct)
            : await _db.Set<Enrollment>().AsNoTracking().Where(e => e.CourseId == courseId).Select(e => e.StudentId).ToListAsync(ct);
        return ids.ToHashSet();
    }

    private async Task<QuizDetailDto?> LoadAsync(Guid id, CancellationToken ct)
    {
        var quiz = await _db.Set<Quiz>().AsNoTracking()
            .Include(x => x.Group).Include(x => x.Course)
            .Include(x => x.Questions).ThenInclude(q => q.Options)
            .AsSplitQuery().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (quiz is null) return null;

        var attempts = await _db.Set<QuizAttempt>().AsNoTracking()
            .Where(a => a.QuizId == id && a.SubmittedAt != null)
            .Select(a => new { a.StudentId, a.Score, a.SubmittedAt })
            .ToListAsync(ct);
        var hasAttempts = await _db.Set<QuizAttempt>().AnyAsync(a => a.QuizId == id, ct); // includes running attempts

        var audience = await AudienceIdsAsync(quiz.GroupId, quiz.CourseId, ct);
        audience.UnionWith(attempts.Select(a => a.StudentId));
        var names = await _db.Students.AsNoTracking().Where(s => audience.Contains(s.Id))
            .ToDictionaryAsync(s => s.Id, s => s.FullName, ct);

        var students = audience.Select(sid =>
        {
            var mine = attempts.Where(a => a.StudentId == sid).ToList();
            return new QuizStudentRowDto(sid, names.GetValueOrDefault(sid, "—"), mine.Count,
                mine.Count == 0 ? null : mine.Max(a => a.Score), mine.Count == 0 ? null : mine.Max(a => a.SubmittedAt));
        }).OrderBy(s => s.StudentName).ToList();

        var questions = quiz.Questions.OrderBy(q => q.SortOrder).Select(q => new QuizQuestionDto(
            q.Id, q.Text, q.Type, q.Points, q.SortOrder,
            q.Options.OrderBy(o => o.SortOrder).Select(o => new QuizOptionDto(o.Id, o.Text, o.IsCorrect)).ToList())).ToList();

        return new QuizDetailDto(
            quiz.Id, quiz.Title, quiz.Description, quiz.GroupId, quiz.Group?.Name, quiz.CourseId, quiz.Course?.Title,
            quiz.OpensAt, quiz.ClosesAt, quiz.TimeLimitMinutes, quiz.MaxAttempts, quiz.ShowAnswers, quiz.IsPublished,
            quiz.Questions.Sum(q => q.Points), hasAttempts, questions, students);
    }

    private static AuditLog Audit(Guid actorId, string action, Guid entityId, string? details) => new()
    {
        ActorUserId = actorId, Action = action, EntityType = "Quiz", EntityId = entityId.ToString(), Details = details
    };
}

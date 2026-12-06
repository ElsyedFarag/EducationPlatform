using System.Globalization;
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
    private const int MaxTargetStudents = 500;
    private static readonly TimeSpan SaudiOffset = TimeSpan.FromHours(3); // Asia/Riyadh has no DST

    private readonly AppDbContext _db;
    private readonly INotifier _notify;
    public QuizService(AppDbContext db, INotifier notify) { _db = db; _notify = notify; }

    private async Task NotifyPublishedAsync(Quiz q, CancellationToken ct)
    {
        var title = "اختبار جديد: " + q.Title;
        var link = $"/student/quizzes/{q.Id}";
        if (q.GroupId is not null || q.CourseId is not null)
        {
            await _notify.NotifyAudienceAsync(q.GroupId, q.CourseId, NotificationType.QuizPublished, title, null, link, ct);
            return;
        }
        var ids = await _db.Set<QuizStudent>().AsNoTracking().Where(x => x.QuizId == q.Id).Select(x => x.StudentId).ToListAsync(ct);
        if (ids.Count > 0) await _notify.NotifyStudentsAsync(ids, NotificationType.QuizPublished, title, null, link, true, ct);
    }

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
                x.LiveClassId, ClassTitle = x.LiveClass == null ? null : (x.LiveClass.Title ?? x.LiveClass.Subject.Name),
                ClassStart = x.LiveClass == null ? (DateTimeOffset?)null : x.LiveClass.StartsAt,
                x.OpensAt, x.ClosesAt, x.TimeLimitMinutes, x.MaxAttempts, x.IsPublished,
                QuestionsCount = x.Questions.Count,
                Points = x.Questions.Select(qq => (decimal?)qq.Points).Sum() ?? 0m
            })
            .ToListAsync(ct);

        var ids = rows.Select(r => r.Id).ToList();
        var attempted = await _db.Set<QuizAttempt>().AsNoTracking()
            .Where(a => ids.Contains(a.QuizId) && a.SubmittedAt != null)
            .Select(a => new { a.QuizId, a.StudentId, a.PendingReview })
            .ToListAsync(ct);

        var result = new List<QuizListItemDto>();
        foreach (var r in rows)
        {
            var audience = await AudienceIdsAsync(r.Id, r.GroupId, r.CourseId, ct);
            var label = r.GroupName ?? r.CourseTitle ?? StudentsLabel(audience.Count);
            var mine = attempted.Where(a => a.QuizId == r.Id).ToList();
            var who = mine.Select(a => a.StudentId).Distinct().ToList();
            audience.UnionWith(who);
            result.Add(new QuizListItemDto(r.Id, r.Title, r.GroupId, r.GroupName, r.CourseId, r.CourseTitle, label,
                r.LiveClassId, ClassLabel(r.ClassTitle, r.ClassStart),
                r.OpensAt, r.ClosesAt, r.TimeLimitMinutes, r.MaxAttempts, r.IsPublished,
                r.QuestionsCount, r.Points, audience.Count, who.Count, mine.Count(a => a.PendingReview)));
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
        if (bad is not null) return Fail(ErrorCodes.ValidationFailed, bad);

        if (req.GroupId is not null && !await _db.Set<Group>().AnyAsync(g => g.Id == req.GroupId, ct))
            return Fail(ErrorCodes.NotFound, "المجموعة غير موجودة");
        if (req.CourseId is not null && !await _db.Set<Course>().AnyAsync(c => c.Id == req.CourseId, ct))
            return Fail(ErrorCodes.NotFound, "الكورس غير موجود");
        if (req.LiveClassId is not null && !await _db.Set<LiveClass>().AnyAsync(c => c.Id == req.LiveClassId, ct))
            return Fail(ErrorCodes.NotFound, "الحصة غير موجودة");

        var quiz = new Quiz { GroupId = req.GroupId, CourseId = req.CourseId };
        if (req.GroupId is null && req.CourseId is null)
        {
            // Hand-picked students, or by default the students invited to the linked class.
            var ids = req.StudentIds is { Count: > 0 }
                ? req.StudentIds.Distinct().ToList()
                : await _db.Set<LiveClassStudent>().AsNoTracking().Where(x => x.LiveClassId == req.LiveClassId)
                    .Select(x => x.StudentId).ToListAsync(ct);
            var err = await CheckStudentsAsync(ids, ct);
            if (err is not null) return Fail(ErrorCodes.ValidationFailed, err);
            foreach (var sid in ids) quiz.Students.Add(new QuizStudent { StudentId = sid });
        }

        Apply(quiz, req);
        _db.Set<Quiz>().Add(quiz);
        _db.AuditLogs.Add(Audit(actorId, "Quiz.Create", quiz.Id, quiz.Title));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<QuizDetailDto>.Ok((await LoadAsync(quiz.Id, ct))!);
    }

    public async Task<ServiceResult<QuizDetailDto>> UpdateAsync(Guid id, QuizRequest req, Guid actorId, CancellationToken ct = default)
    {
        var quiz = await _db.Set<Quiz>().Include(x => x.Students).FirstOrDefaultAsync(x => x.Id == id, ct);
        if (quiz is null) return Fail(ErrorCodes.NotFound, "الاختبار غير موجود");

        var handPicked = quiz.GroupId is null && quiz.CourseId is null;
        // The kind of target is fixed; only the list of a hand-picked quiz may change.
        var bad = Validate(req with
        {
            GroupId = quiz.GroupId, CourseId = quiz.CourseId,
            StudentIds = handPicked ? req.StudentIds ?? quiz.Students.Select(s => s.StudentId).ToList() : null
        });
        if (bad is null && req.IsPublished && !await _db.Set<QuizQuestion>().AnyAsync(x => x.QuizId == id, ct))
            bad = "أضف أسئلة أولاً ثم انشر الاختبار";
        if (bad is not null) return Fail(ErrorCodes.ValidationFailed, bad);
        if (req.LiveClassId is not null && req.LiveClassId != quiz.LiveClassId && !await _db.Set<LiveClass>().AnyAsync(c => c.Id == req.LiveClassId, ct))
            return Fail(ErrorCodes.NotFound, "الحصة غير موجودة");

        var added = new List<Guid>();
        if (handPicked && req.StudentIds is not null)
        {
            if (req.StudentIds.Count == 0) return Fail(ErrorCodes.ValidationFailed, "اختر طالباً واحداً على الأقل");
            var wanted = req.StudentIds.Distinct().ToHashSet();
            var current = quiz.Students.Select(s => s.StudentId).ToHashSet();
            added = wanted.Except(current).ToList();
            var err = added.Count == 0 ? null : await CheckStudentsAsync(added, ct);
            if (err is not null) return Fail(ErrorCodes.ValidationFailed, err);
            foreach (var s in quiz.Students.Where(s => !wanted.Contains(s.StudentId)).ToList()) quiz.Students.Remove(s);
            foreach (var sid in added) quiz.Students.Add(new QuizStudent { QuizId = id, StudentId = sid });
        }

        var wasPublished = quiz.IsPublished;
        Apply(quiz, req);
        _db.AuditLogs.Add(Audit(actorId, "Quiz.Update", id, quiz.Title));
        await _db.SaveChangesAsync(ct);
        if (!wasPublished && quiz.IsPublished) await NotifyPublishedAsync(quiz, ct);
        else if (wasPublished && quiz.IsPublished && added.Count > 0)
            await _notify.NotifyStudentsAsync(added, NotificationType.QuizPublished, "اختبار جديد: " + quiz.Title, null, $"/student/quizzes/{id}", true, ct);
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
            return Fail(ErrorCodes.NotFound, "الاختبار غير موجود");
        if (await _db.Set<QuizAttempt>().AnyAsync(a => a.QuizId == quizId, ct))
            return Fail(ErrorCodes.InvalidTransition, LockedMessage);

        var bad = ValidateQuestion(req);
        if (bad is not null) return Fail(ErrorCodes.ValidationFailed, bad);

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
        if (ids.Count == 0) return Fail(ErrorCodes.ValidationFailed, "اختر سؤالاً واحداً على الأقل");
        if (!await _db.Set<Quiz>().AnyAsync(x => x.Id == quizId, ct))
            return Fail(ErrorCodes.NotFound, "الاختبار غير موجود");
        if (await _db.Set<QuizAttempt>().AnyAsync(a => a.QuizId == quizId, ct))
            return Fail(ErrorCodes.InvalidTransition, LockedMessage);

        var source = await _db.Set<BankQuestion>().Include(x => x.Options).Where(x => ids.Contains(x.Id)).ToListAsync(ct);
        if (source.Count != ids.Count) return Fail(ErrorCodes.ValidationFailed, "بعض الأسئلة المحددة لم تعد موجودة في البنك");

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
        if (question is null) return Fail(ErrorCodes.NotFound, "السؤال غير موجود");
        if (await _db.Set<QuizAttempt>().AnyAsync(a => a.QuizId == question.QuizId, ct))
            return Fail(ErrorCodes.InvalidTransition, LockedMessage);

        var bad = ValidateQuestion(req);
        if (bad is not null) return Fail(ErrorCodes.ValidationFailed, bad);

        _db.Set<QuizOption>().RemoveRange(question.Options);
        question.Options = new List<QuizOption>();
        ApplyQuestion(question, req);
        // The new options already carry an Id (BaseEntity), so EF would take them for existing rows and UPDATE
        // them when found through the tracked question; mark them as inserts explicitly.
        _db.Set<QuizOption>().AddRange(question.Options);
        _db.AuditLogs.Add(Audit(actorId, "Quiz.UpdateQuestion", question.QuizId, question.Text));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<QuizDetailDto>.Ok((await LoadAsync(question.QuizId, ct))!);
    }

    public async Task<ServiceResult<QuizDetailDto>> DeleteQuestionAsync(Guid questionId, Guid actorId, CancellationToken ct = default)
    {
        var question = await _db.Set<QuizQuestion>().FirstOrDefaultAsync(x => x.Id == questionId, ct);
        if (question is null) return Fail(ErrorCodes.NotFound, "السؤال غير موجود");
        if (await _db.Set<QuizAttempt>().AnyAsync(a => a.QuizId == question.QuizId, ct))
            return Fail(ErrorCodes.InvalidTransition, LockedMessage);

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
        IReadOnlyList<AttemptResultDto> list = attempts.Select(a => QuizReview.Build(a, questions, showAnswers: true)).ToList();
        return ServiceResult<IReadOnlyList<AttemptResultDto>>.Ok(list);
    }

    public async Task<ServiceResult<AttemptResultDto>> GradeAttemptAsync(Guid attemptId, GradeAttemptRequest req, Guid actorId, CancellationToken ct = default)
    {
        var attempt = await _db.Set<QuizAttempt>().Include(a => a.Answers).FirstOrDefaultAsync(a => a.Id == attemptId, ct);
        if (attempt is null || attempt.SubmittedAt is null)
            return ServiceResult<AttemptResultDto>.Fail(ErrorCodes.NotFound, "المحاولة غير موجودة أو لم تُسلَّم بعد");
        if (attempt.TimedOut)
            return ServiceResult<AttemptResultDto>.Fail(ErrorCodes.InvalidTransition, "انتهى وقت هذه المحاولة دون تسليم، فلا يوجد ما يُصحَّح");

        var questions = await _db.Set<QuizQuestion>().AsNoTracking().Include(x => x.Options)
            .Where(x => x.QuizId == attempt.QuizId).ToListAsync(ct);
        var byId = questions.ToDictionary(q => q.Id);
        var grades = req.Grades ?? new List<EssayGradeRequest>();
        if (grades.Count == 0) return ServiceResult<AttemptResultDto>.Fail(ErrorCodes.ValidationFailed, "لا توجد درجات للحفظ");

        foreach (var g in grades)
        {
            if (!byId.TryGetValue(g.QuestionId, out var q) || q.Type != QuestionType.Essay)
                return ServiceResult<AttemptResultDto>.Fail(ErrorCodes.ValidationFailed, "يمكن تصحيح الأسئلة المقالية فقط");
            if (g.Points < 0 || g.Points > q.Points)
                return ServiceResult<AttemptResultDto>.Fail(ErrorCodes.ValidationFailed, $"الدرجة يجب أن تكون بين 0 و {q.Points.ToString("0.##", CultureInfo.InvariantCulture)}");
            if (g.Feedback is { Length: > 2000 })
                return ServiceResult<AttemptResultDto>.Fail(ErrorCodes.ValidationFailed, "الملاحظة طويلة جداً");
            var ans = attempt.Answers.FirstOrDefault(a => a.QuestionId == g.QuestionId);
            if (ans is null || string.IsNullOrWhiteSpace(ans.TextAnswer))
                return ServiceResult<AttemptResultDto>.Fail(ErrorCodes.ValidationFailed, "الطالب لم يُجب على هذا السؤال");
            ans.AwardedPoints = Math.Round(g.Points, 2);
            ans.Feedback = string.IsNullOrWhiteSpace(g.Feedback) ? null : g.Feedback.Trim();
        }

        var wasPending = attempt.PendingReview;
        QuizReview.Score(attempt, questions);
        _db.AuditLogs.Add(Audit(actorId, "Quiz.Grade", attempt.QuizId,
            $"attempt {attempt.AttemptNumber}: {(attempt.Score is null ? "partial" : $"{attempt.Score}/{attempt.MaxScore}")}"));
        await _db.SaveChangesAsync(ct);

        if (wasPending && !attempt.PendingReview)
        {
            var title = await _db.Set<Quiz>().Where(q => q.Id == attempt.QuizId).Select(q => q.Title).FirstAsync(ct);
            await _notify.NotifyStudentsAsync(new[] { attempt.StudentId }, NotificationType.QuizGraded, "تم تصحيح الاختبار: " + title,
                null, $"/student/quiz-attempts/{attempt.Id}", true, ct);
        }
        return ServiceResult<AttemptResultDto>.Ok(QuizReview.Build(attempt, questions, showAnswers: true));
    }

    // ---------------- helpers ----------------
    private static ServiceResult<QuizDetailDto> Fail(string code, string message) => ServiceResult<QuizDetailDto>.Fail(code, message);

    private static string? Validate(QuizRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Title)) return "أدخل عنوان الاختبار";
        if (r.Title.Trim().Length > 200) return "العنوان طويل جداً";
        if (r.Description is { Length: > 2000 }) return "الوصف طويل جداً";
        if (r.GroupId is not null && r.CourseId is not null) return "اختر جهة واحدة فقط للاختبار";
        if (r.GroupId is null && r.CourseId is null)
        {
            if (r.StudentIds is null or { Count: 0 } && r.LiveClassId is null) return "اختر مجموعة أو كورساً أو طلاباً محددين أو حصة";
            if (r.StudentIds is { Count: > MaxTargetStudents }) return $"الحد الأقصى {MaxTargetStudents} طالب";
        }
        if (r.MaxAttempts < 1 || r.MaxAttempts > 10) return "عدد المحاولات بين 1 و 10";
        if (r.TimeLimitMinutes is < 1 or > 300) return "مدة الاختبار بين 1 و 300 دقيقة";
        if (r.OpensAt is not null && r.ClosesAt is not null && r.ClosesAt <= r.OpensAt) return "موعد الإغلاق يجب أن يكون بعد موعد الفتح";
        return null;
    }

    /// Hand-picked students must exist and be active.
    private async Task<string?> CheckStudentsAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct)
    {
        if (ids.Count == 0) return "اختر طالباً واحداً على الأقل (الحصة المختارة ليس فيها طلاب)";
        if (ids.Count > MaxTargetStudents) return $"الحد الأقصى {MaxTargetStudents} طالب";
        var users = await _db.Students.AsNoTracking().Where(s => ids.Contains(s.Id)).Select(s => s.UserId).ToListAsync(ct);
        if (users.Count != ids.Count) return "بعض الطلاب المحددين غير موجودين";
        if (await _db.Users.AnyAsync(u => users.Contains(u.Id) && u.Status != AccountStatus.Approved, ct))
            return "لا يمكن توجيه اختبار إلى طالب غير نشط";
        return null;
    }

    private static void Apply(Quiz q, QuizRequest r)
    {
        q.Title = r.Title.Trim();
        q.Description = string.IsNullOrWhiteSpace(r.Description) ? null : r.Description.Trim();
        q.LiveClassId = r.LiveClassId;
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
        if (!Enum.IsDefined(r.Type)) return "نوع السؤال غير صحيح";
        var opts = r.Options ?? new List<OptionRequest>();
        if (r.Type == QuestionType.Essay) return opts.Count == 0 ? null : "السؤال المقالي ليس له اختيارات";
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
        if (r.Type == QuestionType.Essay) return;
        var i = 0;
        foreach (var o in r.Options)
            q.Options.Add(new QuizOption { Text = o.Text.Trim(), IsCorrect = o.IsCorrect, SortOrder = ++i });
    }

    private async Task<HashSet<Guid>> AudienceIdsAsync(Guid quizId, Guid? groupId, Guid? courseId, CancellationToken ct)
    {
        List<Guid> ids = groupId is not null
            ? await _db.Set<GroupStudent>().AsNoTracking().Where(g => g.GroupId == groupId).Select(g => g.StudentId).ToListAsync(ct)
            : courseId is not null
                ? await _db.Set<Enrollment>().AsNoTracking().Where(e => e.CourseId == courseId).Select(e => e.StudentId).ToListAsync(ct)
                : await _db.Set<QuizStudent>().AsNoTracking().Where(x => x.QuizId == quizId).Select(x => x.StudentId).ToListAsync(ct);
        return ids.ToHashSet();
    }

    private static string StudentsLabel(int n) => n == 1 ? "طالب محدد" : $"طلاب محددون ({n})";

    private static string? ClassLabel(string? title, DateTimeOffset? startsAt) =>
        title is null || startsAt is null ? null
            : $"{title} - {startsAt.Value.ToOffset(SaudiOffset).ToString("yyyy/MM/dd", CultureInfo.InvariantCulture)}";

    private async Task<QuizDetailDto?> LoadAsync(Guid id, CancellationToken ct)
    {
        var quiz = await _db.Set<Quiz>().AsNoTracking()
            .Include(x => x.Group).Include(x => x.Course)
            .Include(x => x.LiveClass).ThenInclude(c => c!.Subject)
            .Include(x => x.Questions).ThenInclude(q => q.Options)
            .AsSplitQuery().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (quiz is null) return null;

        var attempts = await _db.Set<QuizAttempt>().AsNoTracking()
            .Where(a => a.QuizId == id && a.SubmittedAt != null)
            .Select(a => new { a.StudentId, a.Score, a.SubmittedAt, a.PendingReview })
            .ToListAsync(ct);
        var hasAttempts = await _db.Set<QuizAttempt>().AnyAsync(a => a.QuizId == id, ct); // includes running attempts

        var targets = await AudienceIdsAsync(id, quiz.GroupId, quiz.CourseId, ct);
        var audience = new HashSet<Guid>(targets);
        audience.UnionWith(attempts.Select(a => a.StudentId));
        var names = await _db.Students.AsNoTracking().Where(s => audience.Contains(s.Id))
            .ToDictionaryAsync(s => s.Id, s => s.FullName, ct);

        var students = audience.Select(sid =>
        {
            var mine = attempts.Where(a => a.StudentId == sid).ToList();
            return new QuizStudentRowDto(sid, names.GetValueOrDefault(sid, "—"), mine.Count,
                mine.Count == 0 ? null : mine.Max(a => a.Score), mine.Count == 0 ? null : mine.Max(a => a.SubmittedAt),
                mine.Count(a => a.PendingReview));
        }).OrderBy(s => s.StudentName).ToList();

        var handPicked = quiz.GroupId is null && quiz.CourseId is null;
        var targetStudents = handPicked
            ? targets.Select(t => new QuizTargetStudentDto(t, names.GetValueOrDefault(t, "—"))).OrderBy(t => t.FullName).ToList()
            : new List<QuizTargetStudentDto>();

        var questions = quiz.Questions.OrderBy(q => q.SortOrder).Select(q => new QuizQuestionDto(
            q.Id, q.Text, q.Type, q.Points, q.SortOrder,
            q.Options.OrderBy(o => o.SortOrder).Select(o => new QuizOptionDto(o.Id, o.Text, o.IsCorrect)).ToList())).ToList();

        return new QuizDetailDto(
            quiz.Id, quiz.Title, quiz.Description, quiz.GroupId, quiz.Group?.Name, quiz.CourseId, quiz.Course?.Title,
            quiz.Group?.Name ?? quiz.Course?.Title ?? StudentsLabel(targets.Count),
            quiz.LiveClassId, ClassLabel(quiz.LiveClass?.Title ?? quiz.LiveClass?.Subject.Name, quiz.LiveClass?.StartsAt),
            quiz.OpensAt, quiz.ClosesAt, quiz.TimeLimitMinutes, quiz.MaxAttempts, quiz.ShowAnswers, quiz.IsPublished,
            quiz.Questions.Sum(q => q.Points), hasAttempts, questions, students, targetStudents);
    }

    private static AuditLog Audit(Guid actorId, string action, Guid entityId, string? details) => new()
    {
        ActorUserId = actorId, Action = action, EntityType = "Quiz", EntityId = entityId.ToString(), Details = details
    };
}

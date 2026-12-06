using EducationPlatform.Application.Common;
using EducationPlatform.Application.Quizzes;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Quizzes;

public class QuestionBankService : IQuestionBankService
{
    private readonly AppDbContext _db;
    public QuestionBankService(AppDbContext db) => _db = db;

    public async Task<IReadOnlyList<BankQuestionDto>> ListAsync(Guid? subjectId, string? search, CancellationToken ct = default)
    {
        var q = _db.Set<BankQuestion>().AsNoTracking().Include(x => x.Options).Include(x => x.Subject).AsQueryable();
        if (subjectId is not null) q = q.Where(x => x.SubjectId == subjectId);
        if (!string.IsNullOrWhiteSpace(search)) { var t = search.Trim(); q = q.Where(x => x.Text.Contains(t)); }

        var rows = await q.OrderByDescending(x => x.CreatedAt).Take(500).ToListAsync(ct);
        return rows.Select(ToDto).ToList();
    }

    public async Task<ServiceResult<BankQuestionDto>> CreateAsync(BankQuestionRequest req, Guid actorId, CancellationToken ct = default)
    {
        var bad = await ValidateAsync(req, ct);
        if (bad is not null) return ServiceResult<BankQuestionDto>.Fail(ErrorCodes.ValidationFailed, bad);

        var q = new BankQuestion();
        Apply(q, req);
        _db.Set<BankQuestion>().Add(q);
        _db.AuditLogs.Add(Audit(actorId, "Bank.Create", q.Id, q.Text));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<BankQuestionDto>.Ok((await LoadAsync(q.Id, ct))!);
    }

    public async Task<ServiceResult<BankQuestionDto>> UpdateAsync(Guid id, BankQuestionRequest req, Guid actorId, CancellationToken ct = default)
    {
        var q = await _db.Set<BankQuestion>().Include(x => x.Options).FirstOrDefaultAsync(x => x.Id == id, ct);
        if (q is null) return ServiceResult<BankQuestionDto>.Fail(ErrorCodes.NotFound, "السؤال غير موجود في البنك");
        var bad = await ValidateAsync(req, ct);
        if (bad is not null) return ServiceResult<BankQuestionDto>.Fail(ErrorCodes.ValidationFailed, bad);

        _db.Set<BankOption>().RemoveRange(q.Options);
        q.Options = new List<BankOption>();
        Apply(q, req);
        // New options already carry an Id (BaseEntity): without this EF would UPDATE rows that do not exist.
        _db.Set<BankOption>().AddRange(q.Options);
        _db.AuditLogs.Add(Audit(actorId, "Bank.Update", id, q.Text));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<BankQuestionDto>.Ok((await LoadAsync(id, ct))!);
    }

    public async Task<ServiceResult> DeleteAsync(Guid id, Guid actorId, CancellationToken ct = default)
    {
        var q = await _db.Set<BankQuestion>().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (q is null) return ServiceResult.Fail(ErrorCodes.NotFound, "السؤال غير موجود في البنك");
        _db.Set<BankQuestion>().Remove(q); // quizzes keep their own copies
        _db.AuditLogs.Add(Audit(actorId, "Bank.Delete", id, q.Text));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<BankQuestionDto>> SaveFromQuizQuestionAsync(Guid quizQuestionId, Guid? subjectId, Guid actorId, CancellationToken ct = default)
    {
        var src = await _db.Set<QuizQuestion>().AsNoTracking().Include(x => x.Options).FirstOrDefaultAsync(x => x.Id == quizQuestionId, ct);
        if (src is null) return ServiceResult<BankQuestionDto>.Fail(ErrorCodes.NotFound, "السؤال غير موجود");
        if (subjectId is not null && !await _db.Set<Subject>().AnyAsync(s => s.Id == subjectId, ct))
            return ServiceResult<BankQuestionDto>.Fail(ErrorCodes.ValidationFailed, "المادة المحددة غير موجودة");

        // Don't pile up duplicates when the teacher saves the same question twice.
        if (await _db.Set<BankQuestion>().AnyAsync(b => b.Text == src.Text && b.Type == src.Type, ct))
            return ServiceResult<BankQuestionDto>.Fail(ErrorCodes.ValidationFailed, "هذا السؤال موجود في البنك بالفعل");

        var q = new BankQuestion { Text = src.Text, Type = src.Type, Points = src.Points, SubjectId = subjectId };
        foreach (var o in src.Options.OrderBy(o => o.SortOrder))
            q.Options.Add(new BankOption { Text = o.Text, IsCorrect = o.IsCorrect, SortOrder = o.SortOrder });
        _db.Set<BankQuestion>().Add(q);
        _db.AuditLogs.Add(Audit(actorId, "Bank.SaveFromQuiz", q.Id, q.Text));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<BankQuestionDto>.Ok((await LoadAsync(q.Id, ct))!);
    }

    // ---------------- helpers ----------------
    private async Task<string?> ValidateAsync(BankQuestionRequest r, CancellationToken ct)
    {
        // Same rules as a question inside a quiz.
        var bad = QuizService.ValidateQuestion(new QuestionRequest(r.Text, r.Type, r.Points, r.Options));
        if (bad is not null) return bad;
        if (r.SubjectId is not null && !await _db.Set<Subject>().AnyAsync(s => s.Id == r.SubjectId, ct))
            return "المادة المحددة غير موجودة";
        return null;
    }

    private static void Apply(BankQuestion q, BankQuestionRequest r)
    {
        q.Text = r.Text.Trim();
        q.Type = r.Type;
        q.Points = Math.Round(r.Points, 2);
        q.SubjectId = r.SubjectId;
        var i = 0;
        foreach (var o in r.Options ?? new List<OptionRequest>())
            q.Options.Add(new BankOption { Text = o.Text.Trim(), IsCorrect = o.IsCorrect, SortOrder = ++i });
    }

    private async Task<BankQuestionDto?> LoadAsync(Guid id, CancellationToken ct)
    {
        var q = await _db.Set<BankQuestion>().AsNoTracking().Include(x => x.Options).Include(x => x.Subject).FirstOrDefaultAsync(x => x.Id == id, ct);
        return q is null ? null : ToDto(q);
    }

    private static BankQuestionDto ToDto(BankQuestion q) => new(
        q.Id, q.Text, q.Type, q.Points, q.SubjectId, q.Subject?.Name,
        q.Options.OrderBy(o => o.SortOrder).Select(o => new QuizOptionDto(o.Id, o.Text, o.IsCorrect)).ToList());

    private static AuditLog Audit(Guid actorId, string action, Guid entityId, string? details) => new()
    {
        ActorUserId = actorId, Action = action, EntityType = "BankQuestion", EntityId = entityId.ToString(), Details = details
    };
}

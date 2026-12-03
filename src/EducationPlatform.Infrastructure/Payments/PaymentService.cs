using EducationPlatform.Application.Notifications;
using EducationPlatform.Application.Assignments;
using EducationPlatform.Application.Common;
using EducationPlatform.Application.Payments;
using EducationPlatform.Application.Storage;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Payments;

public class PaymentService : IPaymentService
{
    private readonly AppDbContext _db;
    private readonly IFileStorage _files;
    private readonly TimeProvider _clock;

    private readonly INotifier _notify;

    public PaymentService(AppDbContext db, IFileStorage files, TimeProvider clock, INotifier notify)
    {
        _db = db; _files = files; _clock = clock; _notify = notify;
    }

    public async Task<IReadOnlyList<PaymentDto>> ListAsync(
        PaymentStatus? status, Guid? groupId, Guid? courseId, Guid? studentId, string? month, CancellationToken ct = default) =>
        (await PageAsync(status, groupId, courseId, studentId, month, 1, 300, ct)).Items;

    public async Task<(IReadOnlyList<PaymentDto> Items, int Total)> PageAsync(
        PaymentStatus? status, Guid? groupId, Guid? courseId, Guid? studentId, string? month, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 300);
        var q = _db.Set<Payment>().AsNoTracking().AsQueryable();
        if (status is not null) q = q.Where(p => p.Status == status);
        if (groupId is not null) q = q.Where(p => p.GroupId == groupId);
        if (courseId is not null) q = q.Where(p => p.CourseId == courseId);
        if (studentId is not null) q = q.Where(p => p.StudentId == studentId);
        if (!string.IsNullOrWhiteSpace(month)) q = q.Where(p => p.PeriodMonth == month);

        var total = await q.CountAsync(ct);
        var rows = await q.OrderByDescending(p => p.CreatedAt).ThenBy(p => p.Id)
            .Skip((page - 1) * pageSize).Take(pageSize).Select(Projection).ToListAsync(ct);
        return (rows, total);
    }

    public async Task<PaymentSummaryDto> SummaryAsync(CancellationToken ct = default)
    {
        var pending = await _db.Set<Payment>().CountAsync(p => p.Status == PaymentStatus.Pending, ct);

        // "This month" = the Saudi calendar month, in UTC bounds.
        var today = PaymentRules.SaudiToday(_clock.GetUtcNow());
        var start = new DateTimeOffset(today.Year, today.Month, 1, 0, 0, 0, TimeSpan.FromHours(3));
        var end = start.AddMonths(1);
        var amounts = await _db.Set<Payment>().AsNoTracking()
            .Where(p => p.Status == PaymentStatus.Approved && p.ReviewedAt >= start && p.ReviewedAt < end)
            .Select(p => p.Amount).ToListAsync(ct); // summed in memory: SQL Server can't translate decimal Sum over this shape reliably in every setup
        return new PaymentSummaryDto(pending, amounts.Sum());
    }

    public async Task<ServiceResult<PaymentDto>> GetAsync(Guid id, CancellationToken ct = default)
    {
        var dto = await LoadAsync(id, ct);
        return dto is null
            ? ServiceResult<PaymentDto>.Fail(ErrorCodes.NotFound, "الدفعة غير موجودة")
            : ServiceResult<PaymentDto>.Ok(dto);
    }

    public async Task<ServiceResult<PaymentDto>> ApproveAsync(Guid id, Guid actorId, CancellationToken ct = default)
    {
        var p = await _db.Set<Payment>().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (p is null) return ServiceResult<PaymentDto>.Fail(ErrorCodes.NotFound, "الدفعة غير موجودة");
        if (p.Status != PaymentStatus.Pending)
            return ServiceResult<PaymentDto>.Fail(ErrorCodes.InvalidTransition, "تمت مراجعة هذه الدفعة مسبقاً");

        p.Status = PaymentStatus.Approved;
        p.ReviewedAt = _clock.GetUtcNow();
        p.ReviewedByUserId = actorId;
        p.RejectionReason = null;
        _db.AuditLogs.Add(Audit(actorId, "Payment.Approve", p.Id, $"{p.Amount}"));
        try { await _db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException)
        {
            return ServiceResult<PaymentDto>.Fail(ErrorCodes.InvalidTransition, "تمت مراجعة هذه الدفعة للتو");
        }
        await _notify.NotifyStudentsAsync(new[] { p.StudentId }, NotificationType.PaymentApproved,
            "تم اعتماد دفعتك", $"المبلغ: {p.Amount:0.##}", "/student/payments", true, ct);
        return ServiceResult<PaymentDto>.Ok((await LoadAsync(id, ct))!);
    }

    public async Task<ServiceResult<PaymentDto>> RejectAsync(Guid id, string reason, Guid actorId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(reason)) return ServiceResult<PaymentDto>.Fail(ErrorCodes.ValidationFailed, "اكتب سبب الرفض");
        if (reason.Trim().Length > 500) return ServiceResult<PaymentDto>.Fail(ErrorCodes.ValidationFailed, "سبب الرفض طويل جداً");

        var p = await _db.Set<Payment>().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (p is null) return ServiceResult<PaymentDto>.Fail(ErrorCodes.NotFound, "الدفعة غير موجودة");
        if (p.Status != PaymentStatus.Pending)
            return ServiceResult<PaymentDto>.Fail(ErrorCodes.InvalidTransition, "تمت مراجعة هذه الدفعة مسبقاً");

        p.Status = PaymentStatus.Rejected;
        p.ReviewedAt = _clock.GetUtcNow();
        p.ReviewedByUserId = actorId;
        p.RejectionReason = reason.Trim();
        _db.AuditLogs.Add(Audit(actorId, "Payment.Reject", p.Id, p.RejectionReason));
        try { await _db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException)
        {
            return ServiceResult<PaymentDto>.Fail(ErrorCodes.InvalidTransition, "تمت مراجعة هذه الدفعة للتو");
        }
        await _notify.NotifyStudentsAsync(new[] { p.StudentId }, NotificationType.PaymentRejected,
            "تم رفض دفعتك", p.RejectionReason, "/student/payments", true, ct);
        return ServiceResult<PaymentDto>.Ok((await LoadAsync(id, ct))!);
    }

    public async Task<ServiceResult<PaymentDto>> RecordManualAsync(ManualPaymentRequest req, Guid actorId, CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow();
        var bad = PaymentRules.ValidateAmount(req.Amount)
                  ?? PaymentRules.ValidateTransferDate(req.TransferDate, now)
                  ?? PaymentRules.ValidateText(null, req.Note);
        if ((req.GroupId is null) == (req.CourseId is null)) bad ??= "اختر مجموعة أو كورساً (واحداً فقط)";
        if (req.GroupId is not null && !PaymentRules.IsValidMonth(req.PeriodMonth, now)) bad ??= "اختر شهراً صحيحاً";
        if (bad is not null) return ServiceResult<PaymentDto>.Fail(ErrorCodes.ValidationFailed, bad);

        if (!await _db.Students.AnyAsync(s => s.Id == req.StudentId, ct))
            return ServiceResult<PaymentDto>.Fail(ErrorCodes.NotFound, "الطالب غير موجود");
        if (req.GroupId is not null && !await _db.Set<Group>().AnyAsync(g => g.Id == req.GroupId, ct))
            return ServiceResult<PaymentDto>.Fail(ErrorCodes.NotFound, "المجموعة غير موجودة");
        if (req.CourseId is not null && !await _db.Set<Course>().AnyAsync(c => c.Id == req.CourseId, ct))
            return ServiceResult<PaymentDto>.Fail(ErrorCodes.NotFound, "الكورس غير موجود");

        var month = req.GroupId is null ? null : req.PeriodMonth;
        if (await LiveExistsAsync(req.StudentId, req.GroupId, req.CourseId, month, ct))
            return ServiceResult<PaymentDto>.Fail(ErrorCodes.ValidationFailed, "توجد دفعة قائمة (قيد المراجعة أو معتمدة) لنفس الطالب والفترة");

        var p = new Payment
        {
            StudentId = req.StudentId, GroupId = req.GroupId, CourseId = req.CourseId, PeriodMonth = month,
            Amount = Math.Round(req.Amount, 2), TransferDate = req.TransferDate,
            Note = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim(),
            Status = PaymentStatus.Approved, IsManual = true, ReviewedAt = now, ReviewedByUserId = actorId
        };
        _db.Set<Payment>().Add(p);
        _db.AuditLogs.Add(Audit(actorId, "Payment.RecordManual", p.Id, $"{p.Amount}"));
        try { await _db.SaveChangesAsync(ct); }
        catch (DbUpdateException) { return ServiceResult<PaymentDto>.Fail(ErrorCodes.ValidationFailed, "توجد دفعة قائمة لنفس الطالب والفترة"); }
        return ServiceResult<PaymentDto>.Ok((await LoadAsync(p.Id, ct))!);
    }

    public async Task<ServiceResult<FileContent>> OpenReceiptAsync(Guid id, CancellationToken ct = default)
    {
        var p = await _db.Set<Payment>().AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (p?.ReceiptStoredName is null || p.ReceiptFileName is null || p.ReceiptContentType is null)
            return ServiceResult<FileContent>.Fail(ErrorCodes.NotFound, "لا يوجد إيصال لهذه الدفعة");
        try
        {
            return ServiceResult<FileContent>.Ok(new FileContent(p.ReceiptFileName, p.ReceiptContentType, _files.OpenRead(p.ReceiptStoredName)));
        }
        catch (FileNotFoundException)
        {
            return ServiceResult<FileContent>.Fail(ErrorCodes.NotFound, "الملف غير متوفر على الخادم");
        }
    }

    public async Task<ServiceResult<GroupPaymentReportDto>> GroupReportAsync(Guid groupId, string month, CancellationToken ct = default)
    {
        if (!PaymentRules.IsValidMonth(month, _clock.GetUtcNow()))
            return ServiceResult<GroupPaymentReportDto>.Fail(ErrorCodes.ValidationFailed, "اختر شهراً صحيحاً");

        var g = await _db.Set<Group>().AsNoTracking().Where(x => x.Id == groupId)
            .Select(x => new { x.Name, x.Price }).FirstOrDefaultAsync(ct);
        if (g is null) return ServiceResult<GroupPaymentReportDto>.Fail(ErrorCodes.NotFound, "المجموعة غير موجودة");

        var members = await _db.Set<GroupStudent>().AsNoTracking()
            .Where(m => m.GroupId == groupId)
            .Select(m => new { m.StudentId, m.Student.FullName })
            .ToListAsync(ct);

        var pays = await _db.Set<Payment>().AsNoTracking()
            .Where(p => p.GroupId == groupId && p.PeriodMonth == month && p.Status != PaymentStatus.Rejected)
            .Select(p => new { p.StudentId, p.Status, p.Amount })
            .ToListAsync(ct);

        var rows = members.OrderBy(m => m.FullName).Select(m =>
        {
            var mine = pays.Where(p => p.StudentId == m.StudentId).ToList();
            var paid = mine.Where(p => p.Status == PaymentStatus.Approved).Sum(p => p.Amount);
            var coverage = mine.Any(p => p.Status == PaymentStatus.Approved) ? PaymentCoverage.Paid
                : mine.Any() ? PaymentCoverage.Pending : PaymentCoverage.Unpaid;
            return new GroupPaymentRowDto(m.StudentId, m.FullName, coverage, paid);
        }).ToList();

        return ServiceResult<GroupPaymentReportDto>.Ok(new GroupPaymentReportDto(
            groupId, g.Name, month, g.Price,
            rows.Count(r => r.Coverage == PaymentCoverage.Paid),
            rows.Count(r => r.Coverage == PaymentCoverage.Pending),
            rows.Count(r => r.Coverage == PaymentCoverage.Unpaid), rows));
    }

    // ---------------- helpers ----------------
    private static readonly System.Linq.Expressions.Expression<Func<Payment, PaymentDto>> Projection = p => new PaymentDto(
        p.Id, p.StudentId, p.Student.FullName,
        p.GroupId, p.Group == null ? null : p.Group.Name,
        p.CourseId, p.Course == null ? null : p.Course.Title,
        p.PeriodMonth, p.Amount, p.TransferDate, p.ReferenceNumber, p.Note,
        p.Status, p.ReceiptFileName, p.IsManual, p.CreatedAt, p.ReviewedAt, p.RejectionReason);

    private Task<PaymentDto?> LoadAsync(Guid id, CancellationToken ct) =>
        _db.Set<Payment>().AsNoTracking().Where(p => p.Id == id).Select(Projection).FirstOrDefaultAsync(ct);

    private Task<bool> LiveExistsAsync(Guid studentId, Guid? groupId, Guid? courseId, string? month, CancellationToken ct) =>
        _db.Set<Payment>().AnyAsync(p => p.StudentId == studentId && p.Status != PaymentStatus.Rejected
            && p.GroupId == groupId && p.CourseId == courseId && p.PeriodMonth == month, ct);

    private static AuditLog Audit(Guid actorId, string action, Guid entityId, string? details) => new()
    {
        ActorUserId = actorId, Action = action, EntityType = "Payment", EntityId = entityId.ToString(), Details = details
    };
}

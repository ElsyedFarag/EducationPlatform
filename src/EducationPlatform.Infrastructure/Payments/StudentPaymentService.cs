using EducationPlatform.Infrastructure.Storage;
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

public class StudentPaymentService : IStudentPaymentService
{
    private readonly AppDbContext _db;
    private readonly IFileStorage _files;
    private readonly TimeProvider _clock;

    private readonly INotifier _notify;

    public StudentPaymentService(AppDbContext db, IFileStorage files, TimeProvider clock, INotifier notify)
    {
        _db = db; _files = files; _clock = clock; _notify = notify;
    }

    public async Task<ServiceResult<IReadOnlyList<StudentPaymentDto>>> ListAsync(Guid userId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<IReadOnlyList<StudentPaymentDto>>.Fail(ErrorCodes.NotFound, "حساب الطالب غير موجود");

        IReadOnlyList<StudentPaymentDto> list = await _db.Set<Payment>().AsNoTracking()
            .Where(p => p.StudentId == sid)
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => new StudentPaymentDto(
                p.Id, p.GroupId, p.Group == null ? null : p.Group.Name,
                p.CourseId, p.Course == null ? null : p.Course.Title, p.PeriodMonth,
                p.Amount, p.TransferDate, p.ReferenceNumber, p.Note,
                p.Status, p.ReceiptFileName, p.CreatedAt, p.ReviewedAt, p.RejectionReason))
            .ToListAsync(ct);
        return ServiceResult<IReadOnlyList<StudentPaymentDto>>.Ok(list);
    }

    public async Task<ServiceResult<PaymentTargetsDto>> TargetsAsync(Guid userId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<PaymentTargetsDto>.Fail(ErrorCodes.NotFound, "حساب الطالب غير موجود");

        var groups = await _db.Set<GroupStudent>().AsNoTracking()
            .Where(m => m.StudentId == sid && m.Group.Status == GroupStatus.Active)
            .Select(m => new PayableGroupDto(m.GroupId, m.Group.Name, m.Group.Subject.Name, m.Group.Price))
            .ToListAsync(ct);
        var courses = await _db.Set<Enrollment>().AsNoTracking()
            .Where(e => e.StudentId == sid && e.Course.IsPublished)
            .Select(e => new PayableCourseDto(e.CourseId, e.Course.Title))
            .ToListAsync(ct);

        return ServiceResult<PaymentTargetsDto>.Ok(new PaymentTargetsDto(
            groups.OrderBy(g => g.Name).ToList(), courses.OrderBy(c => c.Title).ToList()));
    }

    public async Task<ServiceResult<StudentPaymentDto>> SubmitAsync(
        Guid userId, SubmitPaymentRequest req, NewFile receipt, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return Fail(ErrorCodes.NotFound, "حساب الطالب غير موجود");

        var now = _clock.GetUtcNow();
        var bad = PaymentRules.ValidateAmount(req.Amount)
                  ?? PaymentRules.ValidateTransferDate(req.TransferDate, now)
                  ?? PaymentRules.ValidateText(req.ReferenceNumber, req.Note);
        if ((req.GroupId is null) == (req.CourseId is null)) bad ??= "اختر مجموعة أو كورساً (واحداً فقط)";
        if (req.GroupId is not null && !PaymentRules.IsValidMonth(req.PeriodMonth, now)) bad ??= "اختر شهراً صحيحاً";
        if (bad is not null) return Fail(ErrorCodes.ValidationFailed, bad);

        var receiptError = PaymentRules.ValidateReceipt(receipt.FileName, receipt.Length, out var name, out var ext, out var contentType);
        if (receiptError is not null) return Fail(ErrorCodes.ValidationFailed, receiptError);
        if (!FileRules.ContentMatchesExtension(receipt.Content, ext)) return Fail(ErrorCodes.ValidationFailed, FileRules.ContentMismatchMessage);

        // The student can only pay for something they actually belong to.
        var allowed = req.GroupId is not null
            ? await _db.Set<GroupStudent>().AnyAsync(m => m.StudentId == sid && m.GroupId == req.GroupId && m.Group.Status == GroupStatus.Active, ct)
            : await _db.Set<Enrollment>().AnyAsync(e => e.StudentId == sid && e.CourseId == req.CourseId && e.Course.IsPublished, ct);
        if (!allowed) return Fail(ErrorCodes.NotFound, "الجهة المختارة غير متاحة لك");

        var month = req.GroupId is null ? null : req.PeriodMonth;
        var exists = await _db.Set<Payment>().AnyAsync(p => p.StudentId == sid && p.Status != PaymentStatus.Rejected
            && p.GroupId == req.GroupId && p.CourseId == req.CourseId && p.PeriodMonth == month, ct);
        if (exists) return Fail(ErrorCodes.ValidationFailed, "يوجد دفع قائم (قيد المراجعة أو معتمد) لنفس الفترة");

        var stored = await _files.SaveAsync(receipt.Content, ext, ct);
        try
        {
            var p = new Payment
            {
                StudentId = sid.Value, GroupId = req.GroupId, CourseId = req.CourseId, PeriodMonth = month,
                Amount = Math.Round(req.Amount, 2), TransferDate = req.TransferDate,
                ReferenceNumber = string.IsNullOrWhiteSpace(req.ReferenceNumber) ? null : req.ReferenceNumber.Trim(),
                Note = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim(),
                ReceiptFileName = name, ReceiptStoredName = stored, ReceiptContentType = contentType, ReceiptSizeBytes = receipt.Length,
                Status = PaymentStatus.Pending
            };
            _db.Set<Payment>().Add(p);
            _db.AuditLogs.Add(new AuditLog
            {
                ActorUserId = userId, Action = "Payment.Submit", EntityType = "Payment", EntityId = p.Id.ToString(), Details = $"{p.Amount}"
            });
            await _db.SaveChangesAsync(ct);
            var who = await _db.Set<Student>().AsNoTracking().Where(x => x.Id == sid.Value).Select(x => x.FullName).FirstOrDefaultAsync(ct);
            await _notify.NotifyTeacherAsync(NotificationType.PaymentSubmitted, "إيصال دفع جديد بانتظار المراجعة",
                $"{who} — {p.Amount:0.##}", "/admin/payments", ct);
            return ServiceResult<StudentPaymentDto>.Ok((await ListOneAsync(sid.Value, p.Id, ct))!);
        }
        catch (DbUpdateException)
        {
            await TryDeleteAsync(stored);
            return Fail(ErrorCodes.ValidationFailed, "يوجد دفع قائم لنفس الفترة");
        }
        catch
        {
            await TryDeleteAsync(stored);
            throw;
        }
    }

    public async Task<ServiceResult> CancelAsync(Guid userId, Guid paymentId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        var p = sid is null ? null : await _db.Set<Payment>().FirstOrDefaultAsync(x => x.Id == paymentId && x.StudentId == sid, ct);
        if (p is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الدفعة غير موجودة");
        if (p.Status != PaymentStatus.Pending)
            return ServiceResult.Fail(ErrorCodes.InvalidTransition, "لا يمكن إلغاء دفعة تمت مراجعتها");

        var stored = p.ReceiptStoredName;
        _db.Set<Payment>().Remove(p);
        _db.AuditLogs.Add(new AuditLog
        {
            ActorUserId = userId, Action = "Payment.Cancel", EntityType = "Payment", EntityId = paymentId.ToString(), Details = $"{p.Amount}"
        });
        await _db.SaveChangesAsync(ct);
        if (stored is not null) await TryDeleteAsync(stored);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<FileContent>> OpenReceiptAsync(Guid userId, Guid paymentId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        // Own receipts only.
        var p = sid is null ? null : await _db.Set<Payment>().AsNoTracking().FirstOrDefaultAsync(x => x.Id == paymentId && x.StudentId == sid, ct);
        if (p?.ReceiptStoredName is null || p.ReceiptFileName is null || p.ReceiptContentType is null)
            return ServiceResult<FileContent>.Fail(ErrorCodes.NotFound, "الإيصال غير موجود");
        try
        {
            return ServiceResult<FileContent>.Ok(new FileContent(p.ReceiptFileName, p.ReceiptContentType, _files.OpenRead(p.ReceiptStoredName)));
        }
        catch (FileNotFoundException)
        {
            return ServiceResult<FileContent>.Fail(ErrorCodes.NotFound, "الملف غير متوفر على الخادم");
        }
    }

    // ---------------- helpers ----------------
    private static ServiceResult<StudentPaymentDto> Fail(string code, string message) =>
        ServiceResult<StudentPaymentDto>.Fail(code, message);

    private Task<Guid?> StudentIdAsync(Guid userId, CancellationToken ct) =>
        _db.Students.AsNoTracking().Where(s => s.UserId == userId).Select(s => (Guid?)s.Id).FirstOrDefaultAsync(ct);

    private Task<StudentPaymentDto?> ListOneAsync(Guid studentId, Guid paymentId, CancellationToken ct) =>
        _db.Set<Payment>().AsNoTracking().Where(p => p.Id == paymentId && p.StudentId == studentId)
            .Select(p => new StudentPaymentDto(
                p.Id, p.GroupId, p.Group == null ? null : p.Group.Name,
                p.CourseId, p.Course == null ? null : p.Course.Title, p.PeriodMonth,
                p.Amount, p.TransferDate, p.ReferenceNumber, p.Note,
                p.Status, p.ReceiptFileName, p.CreatedAt, p.ReviewedAt, p.RejectionReason))
            .FirstOrDefaultAsync(ct);

    private async Task TryDeleteAsync(string stored)
    {
        try { await _files.DeleteAsync(stored); } catch { /* best effort */ }
    }
}

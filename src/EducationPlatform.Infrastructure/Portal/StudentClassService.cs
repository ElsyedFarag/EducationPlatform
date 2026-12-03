using EducationPlatform.Application.Common;
using EducationPlatform.Application.Portal;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.LiveClasses;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Portal;

public class StudentClassService : IStudentClassService
{
    // The link opens shortly before the class and stays valid a while after it starts (late joiners).
    private static readonly TimeSpan OpensBefore = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan ClosesAfterEnd = TimeSpan.FromMinutes(30);

    private const string NotFoundMessage = "الحصة غير موجودة أو غير متاحة لك";

    private readonly AppDbContext _db;
    private readonly TimeProvider _clock;

    public StudentClassService(AppDbContext db, TimeProvider clock)
    {
        _db = db; _clock = clock;
    }

    public async Task<ServiceResult<IReadOnlyList<StudentClassDto>>> ListAsync(
        Guid userId, DateTimeOffset? from, DateTimeOffset? to, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<IReadOnlyList<StudentClassDto>>.Fail(ErrorCodes.NotFound, "حساب الطالب غير موجود");

        var now = _clock.GetUtcNow();
        var f = from ?? now.AddDays(-14);
        var t = to ?? now.AddDays(30);

        var rows = await _db.Set<LiveClassStudent>().AsNoTracking()
            .Where(x => x.StudentId == sid && x.LiveClass.StartsAt >= f && x.LiveClass.StartsAt < t)
            .Select(x => new
            {
                x.LiveClass.Id, x.LiveClass.Title, SubjectName = x.LiveClass.Subject.Name,
                GroupName = x.LiveClass.Group == null ? null : x.LiveClass.Group.Name,
                x.LiveClass.StartsAt, x.LiveClass.DurationMinutes, x.LiveClass.Mode, x.LiveClass.Status,
                x.LiveClass.Location,
                HasLink = x.LiveClass.MeetingUrl != null,
                x.LiveClass.RecordingUrl,
                Mine = x.LiveClass.AttendanceRecords.Where(a => a.StudentId == sid).Select(a => (AttendanceStatus?)a.Status).FirstOrDefault()
            })
            .OrderBy(x => x.StartsAt)
            .ToListAsync(ct);

        IReadOnlyList<StudentClassDto> list = rows.Select(r => new StudentClassDto(
            r.Id, r.Title, r.SubjectName, r.GroupName, r.StartsAt, r.DurationMinutes, r.Mode, r.Status,
            r.Mode == TeachingMode.Online ? null : r.Location,          // location only matters for in-person / hybrid
            r.Mode != TeachingMode.InPerson && r.HasLink,               // never the URL itself
            r.Mine,
            r.Status == LiveClassStatus.Cancelled ? null : r.RecordingUrl)).ToList();
        return ServiceResult<IReadOnlyList<StudentClassDto>>.Ok(list);
    }

    public async Task<ServiceResult<JoinInfoDto>> JoinAsync(Guid userId, Guid classId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<JoinInfoDto>.Fail(ErrorCodes.NotFound, NotFoundMessage);

        // Must be one of the invited students.
        var cls = await _db.Set<LiveClassStudent>().AsNoTracking()
            .Where(x => x.StudentId == sid && x.LiveClassId == classId)
            .Select(x => new
            {
                x.LiveClass.MeetingUrl, x.LiveClass.StartsAt, x.LiveClass.DurationMinutes,
                x.LiveClass.Mode, x.LiveClass.Status, x.LiveClass.GroupId
            })
            .FirstOrDefaultAsync(ct);
        if (cls is null) return ServiceResult<JoinInfoDto>.Fail(ErrorCodes.NotFound, NotFoundMessage);

        if (cls.Status == LiveClassStatus.Cancelled)
            return ServiceResult<JoinInfoDto>.Fail(ErrorCodes.Forbidden, "هذه الحصة ملغاة");
        if (cls.Status == LiveClassStatus.Completed)
            return ServiceResult<JoinInfoDto>.Fail(ErrorCodes.Forbidden, "هذه الحصة انتهت");
        if (cls.Mode == TeachingMode.InPerson)
            return ServiceResult<JoinInfoDto>.Fail(ErrorCodes.ValidationFailed, "هذه حصة حضورية ولا يوجد لها رابط اجتماع");
        if (string.IsNullOrWhiteSpace(cls.MeetingUrl))
            return ServiceResult<JoinInfoDto>.Fail(ErrorCodes.ValidationFailed, "لم يضف المدرس رابط الاجتماع بعد");

        var unpaid = await PaymentBlockAsync(sid.Value, cls.GroupId, cls.StartsAt, ct);
        if (unpaid is not null) return ServiceResult<JoinInfoDto>.Fail(ErrorCodes.Forbidden, unpaid);

        var now = _clock.GetUtcNow();
        if (now < cls.StartsAt - OpensBefore)
            return ServiceResult<JoinInfoDto>.Fail(ErrorCodes.Forbidden, "يفتح رابط الحصة قبل الموعد بـ 10 دقائق");
        if (now > cls.StartsAt.AddMinutes(cls.DurationMinutes) + ClosesAfterEnd)
            return ServiceResult<JoinInfoDto>.Fail(ErrorCodes.Forbidden, "انتهى وقت هذه الحصة");

        return ServiceResult<JoinInfoDto>.Ok(new JoinInfoDto(cls.MeetingUrl));
    }

    // Students may be late up to this long after the start and still count as "late" (not absent).
    private static readonly TimeSpan OnTimeGrace = TimeSpan.FromMinutes(10);

    public async Task<ServiceResult<CheckInResultDto>> CheckInAsync(Guid userId, Guid classId, string code, CancellationToken ct = default)
    {
        const string wrong = "رمز التحضير غير صحيح أو انتهت صلاحيته";
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<CheckInResultDto>.Fail(ErrorCodes.NotFound, NotFoundMessage);

        var isParticipant = await _db.Set<LiveClassStudent>().AnyAsync(x => x.StudentId == sid && x.LiveClassId == classId, ct);
        if (!isParticipant) return ServiceResult<CheckInResultDto>.Fail(ErrorCodes.NotFound, NotFoundMessage);

        var cls = await _db.Set<LiveClass>().FirstOrDefaultAsync(c => c.Id == classId, ct);
        if (cls is null || cls.Status == LiveClassStatus.Cancelled)
            return ServiceResult<CheckInResultDto>.Fail(ErrorCodes.Forbidden, "هذه الحصة ملغاة أو غير متاحة");

        var unpaid = await PaymentBlockAsync(sid.Value, cls.GroupId, cls.StartsAt, ct);
        if (unpaid is not null) return ServiceResult<CheckInResultDto>.Fail(ErrorCodes.Forbidden, unpaid);

        var now = _clock.GetUtcNow();
        if (cls.CheckInCode is null || cls.CheckInExpiresAt is null || cls.CheckInExpiresAt <= now ||
            !System.Security.Cryptography.CryptographicOperations.FixedTimeEquals(
                System.Text.Encoding.ASCII.GetBytes(cls.CheckInCode), System.Text.Encoding.ASCII.GetBytes(code.Trim().PadRight(6))))
            return ServiceResult<CheckInResultDto>.Fail(ErrorCodes.Forbidden, wrong);

        var existing = await _db.Set<Attendance>().FirstOrDefaultAsync(a => a.LiveClassId == classId && a.StudentId == sid, ct);
        // Whatever is already recorded wins (the teacher's mark, or an earlier check-in); a self check-in only fills a gap.
        if (existing is not null)
            return ServiceResult<CheckInResultDto>.Ok(new CheckInResultDto(existing.Status));

        var status = now > cls.StartsAt + OnTimeGrace ? AttendanceStatus.Late : AttendanceStatus.Present;
        var record = new Attendance
        {
            LiveClassId = classId, StudentId = sid.Value, Status = status, MarkedAt = now, MarkedByUserId = userId
        };
        _db.Set<Attendance>().Add(record);
        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // A second tap (or the teacher's own mark) won the race for the same (class, student) key.
            _db.Entry(record).State = EntityState.Detached;
            var winner = await _db.Set<Attendance>().AsNoTracking()
                .FirstOrDefaultAsync(a => a.LiveClassId == classId && a.StudentId == sid, ct);
            if (winner is null) throw;
            return ServiceResult<CheckInResultDto>.Ok(new CheckInResultDto(winner.Status));
        }
        return ServiceResult<CheckInResultDto>.Ok(new CheckInResultDto(status));
    }

    public async Task<ServiceResult<MyAttendanceDto>> MyAttendanceAsync(Guid userId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<MyAttendanceDto>.Fail(ErrorCodes.NotFound, "حساب الطالب غير موجود");

        var valid = _db.Set<Attendance>().AsNoTracking()
            .Where(a => a.StudentId == sid && a.LiveClass.Status != LiveClassStatus.Cancelled);

        var counts = await valid.GroupBy(a => a.Status).Select(g => new { Status = g.Key, N = g.Count() }).ToListAsync(ct);
        int Count(AttendanceStatus s) => counts.Where(c => c.Status == s).Sum(c => c.N);

        var records = await valid.OrderByDescending(a => a.LiveClass.StartsAt).Take(50)
            .Select(a => new
            {
                a.LiveClassId, a.LiveClass.Title, SubjectName = a.LiveClass.Subject.Name, a.LiveClass.StartsAt, a.Status
            })
            .ToListAsync(ct);

        var present = Count(AttendanceStatus.Present);
        var absent = Count(AttendanceStatus.Absent);
        var late = Count(AttendanceStatus.Late);
        var excused = Count(AttendanceStatus.Excused);

        // The teacher's private notes are intentionally not part of this response.
        return ServiceResult<MyAttendanceDto>.Ok(new MyAttendanceDto(
            present, absent, late, excused, LiveClassService.Rate(present, late, absent),
            records.Select(r => new MyAttendanceRecordDto(r.LiveClassId, r.Title, r.SubjectName, r.StartsAt, r.Status)).ToList()));
    }

    /// When the teacher turned on "payment required", a group class needs an approved payment for that class's month.
    /// Returns the message to show, or null when the student may go in. Free groups (price 0) are never blocked.
    private async Task<string?> PaymentBlockAsync(Guid studentId, Guid? groupId, DateTimeOffset startsAt, CancellationToken ct)
    {
        if (groupId is null) return null;
        var required = await _db.Set<PlatformSettings>().AsNoTracking().Select(s => s.RequirePaymentForClasses).FirstOrDefaultAsync(ct);
        if (!required) return null;

        var price = await _db.Set<Group>().AsNoTracking().Where(g => g.Id == groupId).Select(g => g.Price).FirstOrDefaultAsync(ct);
        if (price <= 0) return null;

        var month = startsAt.ToOffset(TimeSpan.FromHours(3)).ToString("yyyy-MM", System.Globalization.CultureInfo.InvariantCulture);
        var paid = await _db.Set<Payment>().AsNoTracking().AnyAsync(p =>
            p.StudentId == studentId && p.GroupId == groupId && p.PeriodMonth == month && p.Status == PaymentStatus.Approved, ct);
        return paid ? null : $"لم يُعتمد اشتراك شهر {month} بعد. أرسل إيصال الدفع من صفحة «مدفوعاتي» أو تواصل مع المدرس.";
    }

    private async Task<Guid?> StudentIdAsync(Guid userId, CancellationToken ct) =>
        await _db.Students.AsNoTracking().Where(s => s.UserId == userId).Select(s => (Guid?)s.Id).FirstOrDefaultAsync(ct);
}

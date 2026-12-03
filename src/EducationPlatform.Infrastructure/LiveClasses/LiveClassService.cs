using System.Globalization;
using EducationPlatform.Application.Common;
using EducationPlatform.Application.LiveClasses;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.LiveClasses;

public class LiveClassService : ILiveClassService
{
    private static readonly TimeSpan SaudiOffset = TimeSpan.FromHours(3); // Asia/Riyadh has no DST

    private readonly AppDbContext _db;
    private readonly TimeProvider _clock;

    public LiveClassService(AppDbContext db, TimeProvider clock)
    {
        _db = db; _clock = clock;
    }

    // ---------------- queries ----------------
    public async Task<IReadOnlyList<LiveClassListItemDto>> ListAsync(
        DateTimeOffset? from, DateTimeOffset? to, Guid? groupId, LiveClassStatus? status, CancellationToken ct = default)
    {
        var q = _db.Set<LiveClass>().AsNoTracking().AsQueryable();
        if (from.HasValue) { var v = from.Value; q = q.Where(c => c.StartsAt >= v); }
        if (to.HasValue) { var v = to.Value; q = q.Where(c => c.StartsAt < v); }
        if (groupId.HasValue) { var v = groupId.Value; q = q.Where(c => c.GroupId == v); }
        if (status.HasValue) { var v = status.Value; q = q.Where(c => c.Status == v); }

        var rows = await q.OrderBy(c => c.StartsAt)
            .Select(c => new
            {
                c.Id, c.Title, SubjectName = c.Subject.Name, c.GroupId,
                GroupName = c.Group == null ? null : c.Group.Name,
                c.StartsAt, c.DurationMinutes, c.Mode, c.Status,
                Participants = c.Students.Count, Recorded = c.AttendanceRecords.Count
            })
            .ToListAsync(ct);

        return rows.Select(r => new LiveClassListItemDto(r.Id, r.Title, r.SubjectName, r.GroupId, r.GroupName,
            r.StartsAt, r.DurationMinutes, r.Mode, r.Status, r.Participants, r.Recorded)).ToList();
    }

    public async Task<LiveClassDetailDto?> GetAsync(Guid id, CancellationToken ct = default)
    {
        var c = await _db.Set<LiveClass>().AsNoTracking().AsSplitQuery()
            .Include(x => x.Subject).Include(x => x.Group)
            .Include(x => x.Students).ThenInclude(s => s.Student)
            .Include(x => x.AttendanceRecords)
            .FirstOrDefaultAsync(x => x.Id == id, ct);
        if (c is null) return null;

        var records = c.AttendanceRecords.ToDictionary(a => a.StudentId);
        var participants = c.Students
            .Select(s =>
            {
                records.TryGetValue(s.StudentId, out var rec);
                return new ParticipantDto(s.StudentId, s.Student.FullName, rec?.Status, rec?.Note);
            })
            .OrderBy(p => p.FullName)
            .ToList();

        return new LiveClassDetailDto(c.Id, c.Title, c.SubjectId, c.Subject.Name, c.GroupId, c.Group?.Name,
            c.StartsAt, c.DurationMinutes, c.Mode, c.MeetingUrl, c.Location, c.Status, c.Notes, c.CreatedAt, participants,
            c.RecordingUrl, ActiveCode(c), ActiveCode(c) is null ? null : c.CheckInExpiresAt);
    }

    // ---------------- create / update / status / delete ----------------
    public async Task<ServiceResult<LiveClassDetailDto>> CreateAsync(LiveClassRequest req, Guid actorId, CancellationToken ct = default)
    {
        var bad = await ValidateAsync(req, ct);
        if (bad is not null) return ServiceResult<LiveClassDetailDto>.Fail(bad.ErrorCode!, bad.Message);
        if (!req.IgnoreConflicts)
        {
            var clash = await FindConflictAsync(req, null, ct);
            if (clash is not null) return ServiceResult<LiveClassDetailDto>.Fail(ErrorCodes.ScheduleConflict, clash);
        }

        var cls = new LiveClass();
        Apply(cls, req);
        _db.Set<LiveClass>().Add(cls);

        // A class tied to a group starts with the group's active students; the teacher can adjust the list afterwards.
        if (req.GroupId.HasValue)
        {
            var gid = req.GroupId.Value;
            var ids = await (from gs in _db.Set<GroupStudent>()
                             join s in _db.Students on gs.StudentId equals s.Id
                             join u in _db.Users on s.UserId equals u.Id
                             where gs.GroupId == gid && u.Status == AccountStatus.Approved
                             select s.Id).ToListAsync(ct);
            foreach (var sid in ids)
                _db.Set<LiveClassStudent>().Add(new LiveClassStudent { LiveClassId = cls.Id, StudentId = sid });
        }

        _db.AuditLogs.Add(Audit(actorId, "LiveClass.Create", cls.Id, cls.StartsAt.ToString("u")));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<LiveClassDetailDto>.Ok((await GetAsync(cls.Id, ct))!);
    }

    public async Task<ServiceResult<LiveClassDetailDto>> UpdateAsync(Guid id, LiveClassRequest req, Guid actorId, CancellationToken ct = default)
    {
        var cls = await _db.Set<LiveClass>().FirstOrDefaultAsync(c => c.Id == id, ct);
        if (cls is null) return ServiceResult<LiveClassDetailDto>.Fail(ErrorCodes.NotFound, "الحصة غير موجودة");

        var bad = await ValidateAsync(req, ct);
        if (bad is not null) return ServiceResult<LiveClassDetailDto>.Fail(bad.ErrorCode!, bad.Message);
        if (!req.IgnoreConflicts)
        {
            var clash = await FindConflictAsync(req, id, ct);
            if (clash is not null) return ServiceResult<LiveClassDetailDto>.Fail(ErrorCodes.ScheduleConflict, clash);
        }

        Apply(cls, req);
        _db.AuditLogs.Add(Audit(actorId, "LiveClass.Update", id, null));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<LiveClassDetailDto>.Ok((await GetAsync(id, ct))!);
    }

    public async Task<ServiceResult> SetStatusAsync(Guid id, LiveClassStatus status, Guid actorId, CancellationToken ct = default)
    {
        var cls = await _db.Set<LiveClass>().FirstOrDefaultAsync(c => c.Id == id, ct);
        if (cls is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الحصة غير موجودة");

        cls.Status = status;
        _db.AuditLogs.Add(Audit(actorId, "LiveClass.SetStatus", id, status.ToString()));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> DeleteAsync(Guid id, Guid actorId, CancellationToken ct = default)
    {
        var cls = await _db.Set<LiveClass>().FirstOrDefaultAsync(c => c.Id == id, ct);
        if (cls is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الحصة غير موجودة");

        _db.Set<LiveClass>().Remove(cls); // participants + attendance go by cascade
        _db.AuditLogs.Add(Audit(actorId, "LiveClass.Delete", id, cls.StartsAt.ToString("u")));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    // ---------------- participants ----------------
    public async Task<ServiceResult> AddParticipantsAsync(Guid id, IReadOnlyCollection<Guid> studentIds, Guid actorId, CancellationToken ct = default)
    {
        var ids = studentIds.Distinct().ToList();
        if (ids.Count == 0) return ServiceResult.Fail(ErrorCodes.ValidationFailed, "اختر طالباً واحداً على الأقل");
        if (!await _db.Set<LiveClass>().AnyAsync(c => c.Id == id, ct))
            return ServiceResult.Fail(ErrorCodes.NotFound, "الحصة غير موجودة");

        var students = await _db.Students.Where(s => ids.Contains(s.Id)).Select(s => new { s.Id, s.UserId }).ToListAsync(ct);
        if (students.Count != ids.Count) return ServiceResult.Fail(ErrorCodes.ValidationFailed, "بعض الطلاب المحددين غير موجودين");

        var userIds = students.Select(s => s.UserId).ToList();
        if (await _db.Users.AnyAsync(u => userIds.Contains(u.Id) && u.Status != AccountStatus.Approved, ct))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "لا يمكن إضافة طالب غير نشط إلى حصة");

        var existing = await _db.Set<LiveClassStudent>()
            .Where(x => x.LiveClassId == id && ids.Contains(x.StudentId))
            .Select(x => x.StudentId).ToListAsync(ct);
        var toAdd = ids.Except(existing).ToList();
        if (toAdd.Count == 0) return ServiceResult.Ok();

        foreach (var sid in toAdd)
            _db.Set<LiveClassStudent>().Add(new LiveClassStudent { LiveClassId = id, StudentId = sid });
        _db.AuditLogs.Add(Audit(actorId, "LiveClass.AddParticipants", id, $"{toAdd.Count} students"));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> RemoveParticipantAsync(Guid id, Guid studentId, Guid actorId, CancellationToken ct = default)
    {
        var link = await _db.Set<LiveClassStudent>().FirstOrDefaultAsync(x => x.LiveClassId == id && x.StudentId == studentId, ct);
        if (link is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الطالب غير مشارك في هذه الحصة");

        _db.Set<LiveClassStudent>().Remove(link);
        var record = await _db.Set<Attendance>().FirstOrDefaultAsync(a => a.LiveClassId == id && a.StudentId == studentId, ct);
        if (record is not null) _db.Set<Attendance>().Remove(record); // no attendance for someone who isn't a participant

        _db.AuditLogs.Add(Audit(actorId, "LiveClass.RemoveParticipant", id, $"student {studentId}"));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    // ---------------- attendance ----------------
    public async Task<ServiceResult> SaveAttendanceAsync(Guid id, IReadOnlyList<AttendanceRecordRequest> records, Guid actorId, CancellationToken ct = default)
    {
        if (records.Count == 0) return ServiceResult.Fail(ErrorCodes.ValidationFailed, "لا توجد سجلات للحفظ");
        if (records.Select(r => r.StudentId).Distinct().Count() != records.Count)
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "يوجد طالب مكرر في السجلات");

        var cls = await _db.Set<LiveClass>().FirstOrDefaultAsync(c => c.Id == id, ct);
        if (cls is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الحصة غير موجودة");
        if (cls.Status == LiveClassStatus.Cancelled)
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "لا يمكن تسجيل الحضور لحصة ملغاة");

        var participants = (await _db.Set<LiveClassStudent>().Where(x => x.LiveClassId == id)
            .Select(x => x.StudentId).ToListAsync(ct)).ToHashSet();
        if (records.Any(r => !participants.Contains(r.StudentId)))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "بعض الطلاب غير مشاركين في هذه الحصة");

        var existing = await _db.Set<Attendance>().Where(a => a.LiveClassId == id).ToListAsync(ct);
        var now = _clock.GetUtcNow();

        foreach (var r in records)
        {
            var row = existing.FirstOrDefault(a => a.StudentId == r.StudentId);
            if (row is null)
            {
                row = new Attendance { LiveClassId = id, StudentId = r.StudentId };
                _db.Set<Attendance>().Add(row);
            }
            row.Status = r.Status;
            row.Note = string.IsNullOrWhiteSpace(r.Note) ? null : r.Note.Trim();
            row.MarkedAt = now;
            row.MarkedByUserId = actorId;
        }

        _db.AuditLogs.Add(Audit(actorId, "LiveClass.SaveAttendance", id, $"{records.Count} records"));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<AttendanceReportDto>> AttendanceReportAsync(string month, Guid? groupId, CancellationToken ct = default)
    {
        if (!DateTime.TryParseExact(month, "yyyy-MM", CultureInfo.InvariantCulture, DateTimeStyles.None, out var m))
            return ServiceResult<AttendanceReportDto>.Fail(ErrorCodes.ValidationFailed, "صيغة الشهر غير صحيحة (yyyy-MM)");

        // Month boundaries in Saudi time, compared against UTC timestamps.
        var start = new DateTimeOffset(m.Year, m.Month, 1, 0, 0, 0, SaudiOffset);
        var end = start.AddMonths(1);

        var classes = _db.Set<LiveClass>().AsNoTracking()
            .Where(c => c.StartsAt >= start && c.StartsAt < end && c.Status != LiveClassStatus.Cancelled);
        if (groupId.HasValue) { var g = groupId.Value; classes = classes.Where(c => c.GroupId == g); }

        var classIds = await classes.Select(c => c.Id).ToListAsync(ct);

        var people = await _db.Set<LiveClassStudent>().AsNoTracking()
            .Where(x => classIds.Contains(x.LiveClassId))
            .Select(x => new { x.StudentId, x.Student.FullName })
            .Distinct().ToListAsync(ct);

        var counts = await _db.Set<Attendance>().AsNoTracking()
            .Where(a => classIds.Contains(a.LiveClassId))
            .GroupBy(a => new { a.StudentId, a.Status })
            .Select(g => new { g.Key.StudentId, g.Key.Status, N = g.Count() })
            .ToListAsync(ct);

        int Count(Guid sid, AttendanceStatus s) => counts.Where(c => c.StudentId == sid && c.Status == s).Sum(c => c.N);

        var rows = people.OrderBy(p => p.FullName).Select(p =>
        {
            var present = Count(p.StudentId, AttendanceStatus.Present);
            var absent = Count(p.StudentId, AttendanceStatus.Absent);
            var late = Count(p.StudentId, AttendanceStatus.Late);
            var excused = Count(p.StudentId, AttendanceStatus.Excused);
            return new AttendanceReportRowDto(p.StudentId, p.FullName, present, absent, late, excused, Rate(present, late, absent));
        }).ToList();

        return ServiceResult<AttendanceReportDto>.Ok(new AttendanceReportDto(month, classIds.Count, rows));
    }

    public static decimal? Rate(int present, int late, int absent)
    {
        var denominator = present + late + absent; // excused is not counted against the student
        return denominator == 0 ? null : Math.Round((decimal)(present + late) * 100 / denominator, 1);
    }

    // ---------------- generate from the group's weekly slots ----------------
    public async Task<ServiceResult<GenerateClassesResult>> GenerateFromGroupAsync(GenerateClassesRequest req, Guid actorId, CancellationToken ct = default)
    {
        var group = await _db.Set<Group>().AsNoTracking().Include(g => g.Slots)
            .FirstOrDefaultAsync(g => g.Id == req.GroupId, ct);
        if (group is null) return ServiceResult<GenerateClassesResult>.Fail(ErrorCodes.NotFound, "المجموعة غير موجودة");
        if (group.Status != GroupStatus.Active)
            return ServiceResult<GenerateClassesResult>.Fail(ErrorCodes.ValidationFailed, "المجموعة غير نشطة");
        if (group.Slots.Count == 0)
            return ServiceResult<GenerateClassesResult>.Fail(ErrorCodes.ValidationFailed, "أضف مواعيد أسبوعية للمجموعة أولاً (من تعديل المجموعة)");

        var url = string.IsNullOrWhiteSpace(req.MeetingUrl) ? null : req.MeetingUrl.Trim();
        if (url is not null && !IsHttpUrl(url))
            return ServiceResult<GenerateClassesResult>.Fail(ErrorCodes.ValidationFailed, "رابط الاجتماع يجب أن يبدأ بـ http:// أو https://");

        var now = _clock.GetUtcNow();
        var today = DateOnly.FromDateTime(now.ToOffset(SaudiOffset).DateTime);
        var firstDay = req.From is { } f && f > today ? f : today;

        // Participants: the group's active students, same rule as creating a single class.
        var groupId = group.Id;
        var studentIds = await (from gs in _db.Set<GroupStudent>()
                                join st in _db.Students on gs.StudentId equals st.Id
                                join u in _db.Users on st.UserId equals u.Id
                                where gs.GroupId == groupId && u.Status == AccountStatus.Approved
                                select st.Id).ToListAsync(ct);

        var existingStarts = (await _db.Set<LiveClass>().AsNoTracking()
            .Where(c => c.GroupId == group.Id && c.Status != LiveClassStatus.Cancelled && c.StartsAt >= now)
            .Select(c => c.StartsAt).ToListAsync(ct)).ToHashSet();

        int created = 0, existed = 0, conflicts = 0;
        var planned = new List<(DateTimeOffset Start, DateTimeOffset End)>();

        for (var day = firstDay; day < firstDay.AddDays(req.Weeks * 7); day = day.AddDays(1))
        {
            foreach (var slot in group.Slots.Where(s => s.Day == day.DayOfWeek).OrderBy(s => s.StartTime))
            {
                var start = new DateTimeOffset(day.ToDateTime(slot.StartTime), SaudiOffset).ToUniversalTime();
                if (start <= now) continue;
                if (existingStarts.Contains(start)) { existed++; continue; }

                var end = start.AddMinutes(slot.DurationMinutes);
                var candidate = new LiveClassRequest
                {
                    SubjectId = group.SubjectId, GroupId = group.Id, StartsAt = start,
                    DurationMinutes = slot.DurationMinutes, Mode = group.Mode
                };
                if (planned.Any(p => p.Start < end && start < p.End) || await FindConflictAsync(candidate, null, ct) is not null)
                {
                    conflicts++;
                    continue;
                }

                var cls = new LiveClass();
                Apply(cls, candidate);
                cls.MeetingUrl = group.Mode == TeachingMode.InPerson ? null : url;
                _db.Set<LiveClass>().Add(cls);
                foreach (var sid in studentIds)
                    _db.Set<LiveClassStudent>().Add(new LiveClassStudent { LiveClassId = cls.Id, StudentId = sid });
                planned.Add((start, end));
                created++;
            }
        }

        if (created > 0)
        {
            _db.AuditLogs.Add(Audit(actorId, "LiveClass.Generate", group.Id, $"{created} classes, {req.Weeks} weeks"));
            await _db.SaveChangesAsync(ct);
        }
        return ServiceResult<GenerateClassesResult>.Ok(new GenerateClassesResult(created, existed, conflicts));
    }

    // ---------------- helpers ----------------
    private async Task<ServiceResult?> ValidateAsync(LiveClassRequest req, CancellationToken ct)
    {
        if (!await _db.Set<Subject>().AnyAsync(s => s.Id == req.SubjectId, ct))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "المادة المحددة غير موجودة");

        if (req.GroupId.HasValue)
        {
            var gid = req.GroupId.Value;
            var group = await _db.Set<Group>().AsNoTracking().Where(g => g.Id == gid)
                .Select(g => new { g.SubjectId }).FirstOrDefaultAsync(ct);
            if (group is null) return ServiceResult.Fail(ErrorCodes.ValidationFailed, "المجموعة المحددة غير موجودة");
            if (group.SubjectId != req.SubjectId)
                return ServiceResult.Fail(ErrorCodes.ValidationFailed, "مادة الحصة يجب أن تطابق مادة المجموعة");
        }

        if (!string.IsNullOrWhiteSpace(req.MeetingUrl) && !IsHttpUrl(req.MeetingUrl))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "رابط الاجتماع يجب أن يبدأ بـ http:// أو https://");

        if (!string.IsNullOrWhiteSpace(req.RecordingUrl) && !IsHttpUrl(req.RecordingUrl))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "رابط التسجيل يجب أن يبدأ بـ http:// أو https://");

        return null;
    }

    /// There is a single teacher, so ANY two non-cancelled classes that overlap in time are a conflict.
    /// Returns a human-readable description of the first clash, or null.
    private async Task<string?> FindConflictAsync(LiveClassRequest req, Guid? excludeId, CancellationToken ct)
    {
        var start = req.StartsAt.ToUniversalTime();
        var end = start.AddMinutes(req.DurationMinutes);
        // Durations are capped at 8h, so only classes starting within that window can overlap.
        var lo = start.AddMinutes(-480);

        var near = await _db.Set<LiveClass>().AsNoTracking()
            .Where(c => c.Status != LiveClassStatus.Cancelled && c.StartsAt > lo && c.StartsAt < end
                        && (excludeId == null || c.Id != excludeId))
            .Select(c => new { c.Title, SubjectName = c.Subject.Name, c.StartsAt, c.DurationMinutes })
            .ToListAsync(ct);

        var clash = near.OrderBy(c => c.StartsAt)
            .FirstOrDefault(c => c.StartsAt.AddMinutes(c.DurationMinutes) > start && c.StartsAt < end);
        if (clash is null) return null;

        var local = clash.StartsAt.ToOffset(SaudiOffset);
        return $"تتعارض هذه الحصة مع «{clash.Title ?? clash.SubjectName}» " +
               $"({local.ToString("yyyy/MM/dd HH:mm", CultureInfo.InvariantCulture)} لمدة {clash.DurationMinutes} دقيقة)";
    }

    private string? ActiveCode(LiveClass c) =>
        c.CheckInCode is not null && c.CheckInExpiresAt > _clock.GetUtcNow() ? c.CheckInCode : null;

    public async Task<ServiceResult<CheckInDto>> OpenCheckInAsync(Guid id, int minutes, Guid actorId, CancellationToken ct = default)
    {
        var cls = await _db.Set<LiveClass>().FirstOrDefaultAsync(c => c.Id == id, ct);
        if (cls is null) return ServiceResult<CheckInDto>.Fail(ErrorCodes.NotFound, "الحصة غير موجودة");
        if (cls.Status == LiveClassStatus.Cancelled)
            return ServiceResult<CheckInDto>.Fail(ErrorCodes.ValidationFailed, "لا يمكن فتح التحضير لحصة ملغاة");

        var now = _clock.GetUtcNow();
        minutes = Math.Clamp(minutes, 1, 120);
        // A fresh random code each time it is opened; reuse is not needed.
        cls.CheckInCode = System.Security.Cryptography.RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
        cls.CheckInExpiresAt = now.AddMinutes(minutes);
        _db.AuditLogs.Add(Audit(actorId, "LiveClass.OpenCheckIn", id, $"{minutes} min"));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<CheckInDto>.Ok(new CheckInDto(cls.CheckInCode, cls.CheckInExpiresAt.Value));
    }

    public async Task<ServiceResult> CloseCheckInAsync(Guid id, Guid actorId, CancellationToken ct = default)
    {
        var cls = await _db.Set<LiveClass>().FirstOrDefaultAsync(c => c.Id == id, ct);
        if (cls is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الحصة غير موجودة");
        cls.CheckInCode = null; cls.CheckInExpiresAt = null;
        _db.AuditLogs.Add(Audit(actorId, "LiveClass.CloseCheckIn", id, null));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    private static void Apply(LiveClass c, LiveClassRequest r)
    {
        c.Title = Clean(r.Title);
        c.SubjectId = r.SubjectId;
        c.GroupId = r.GroupId;
        c.StartsAt = r.StartsAt.ToUniversalTime();
        c.DurationMinutes = r.DurationMinutes;
        c.Mode = r.Mode;
        // Online classes have no physical location; in-person classes have no meeting link.
        c.MeetingUrl = r.Mode == TeachingMode.InPerson ? null : Clean(r.MeetingUrl);
        c.Location = r.Mode == TeachingMode.Online ? null : Clean(r.Location);
        c.Notes = Clean(r.Notes);
        c.RecordingUrl = Clean(r.RecordingUrl);
    }

    // Only http/https: blocks javascript:, data:, file: and similar schemes.
    private static bool IsHttpUrl(string s) =>
        s.Length <= 1000 && Uri.TryCreate(s.Trim(), UriKind.Absolute, out var u) &&
        (u.Scheme == Uri.UriSchemeHttp || u.Scheme == Uri.UriSchemeHttps);

    private static string? Clean(string? v) => string.IsNullOrWhiteSpace(v) ? null : v.Trim();

    private static AuditLog Audit(Guid actorId, string action, Guid entityId, string? details) => new()
    {
        ActorUserId = actorId, Action = action, EntityType = "LiveClass", EntityId = entityId.ToString(), Details = details
    };
}

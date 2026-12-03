using EducationPlatform.Application.Common;
using EducationPlatform.Application.Groups;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Groups;

public class GroupService : IGroupService
{
    private readonly AppDbContext _db;
    private readonly TimeProvider _clock;
    public GroupService(AppDbContext db, TimeProvider clock) { _db = db; _clock = clock; }

    // ---------------- queries ----------------
    public Task<IReadOnlyList<GroupListItemDto>> ListAsync(
        Guid? gradeId, Guid? subjectId, GroupStatus? status, string? search, CancellationToken ct = default) =>
        QueryAsync(gradeId, subjectId, status, search, 0, null, ct);

    public async Task<(IReadOnlyList<GroupListItemDto> Items, int Total)> PageAsync(
        Guid? gradeId, Guid? subjectId, GroupStatus? status, string? search, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var total = await Filter(gradeId, subjectId, status, search).CountAsync(ct);
        return (await QueryAsync(gradeId, subjectId, status, search, (page - 1) * pageSize, pageSize, ct), total);
    }

    private IQueryable<Group> Filter(Guid? gradeId, Guid? subjectId, GroupStatus? status, string? search)
    {
        var q = _db.Set<Group>().AsNoTracking().AsQueryable();
        if (gradeId.HasValue) { var v = gradeId.Value; q = q.Where(g => g.GradeId == v); }
        if (subjectId.HasValue) { var v = subjectId.Value; q = q.Where(g => g.SubjectId == v); }
        if (status.HasValue) { var v = status.Value; q = q.Where(g => g.Status == v); }
        if (!string.IsNullOrWhiteSpace(search)) { var t = search.Trim(); q = q.Where(g => g.Name.Contains(t)); }
        return q;
    }

    private async Task<IReadOnlyList<GroupListItemDto>> QueryAsync(
        Guid? gradeId, Guid? subjectId, GroupStatus? status, string? search, int skip, int? take, CancellationToken ct)
    {
        var ordered = Filter(gradeId, subjectId, status, search).OrderBy(g => g.Name).ThenBy(g => g.Id);
        var paged = take is null ? ordered : ordered.Skip(skip).Take(take.Value);
        var rows = await paged
            .Select(g => new
            {
                g.Id, g.Name, g.GradeId, GradeName = g.Grade.Name, g.SubjectId, SubjectName = g.Subject.Name,
                g.Mode, g.MaxStudents, g.Price, g.Status,
                Count = g.Students.Count,
                Slots = g.Slots.Select(s => new { s.Day, s.StartTime, s.DurationMinutes }).ToList()
            })
            .ToListAsync(ct);

        return rows.Select(r => new GroupListItemDto(
            r.Id, r.Name, r.GradeId, r.GradeName, r.SubjectId, r.SubjectName,
            r.Mode, r.MaxStudents, r.Price, r.Status, r.Count,
            OrderSlots(r.Slots.Select(s => new GroupSlotDto(s.Day, s.StartTime, s.DurationMinutes))))).ToList();
    }

    public async Task<GroupDetailDto?> GetAsync(Guid id, CancellationToken ct = default)
    {
        var g = await _db.Set<Group>().AsNoTracking().AsSplitQuery()
            .Include(x => x.Grade).Include(x => x.Subject).Include(x => x.Slots)
            .Include(x => x.Students).ThenInclude(gs => gs.Student)
            .FirstOrDefaultAsync(x => x.Id == id, ct);
        if (g is null) return null;

        var userIds = g.Students.Select(s => s.Student.UserId).ToList();
        var users = await _db.Users.AsNoTracking()
            .Where(u => userIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, u => (Email: u.Email ?? "", u.Status), ct);

        var students = g.Students
            .Select(gs =>
            {
                users.TryGetValue(gs.Student.UserId, out var u);
                return new GroupStudentDto(gs.StudentId, gs.Student.FullName, u.Email ?? "", u.Status, gs.JoinedAt);
            })
            .OrderBy(s => s.FullName)
            .ToList();

        return new GroupDetailDto(
            g.Id, g.Name, g.GradeId, g.Grade.Name, g.SubjectId, g.Subject.Name,
            g.Mode, g.MaxStudents, g.Price, g.Status, students.Count,
            OrderSlots(g.Slots.Select(s => new GroupSlotDto(s.Day, s.StartTime, s.DurationMinutes))),
            g.Description, g.CreatedAt, students);
    }

    // ---------------- create / update / delete ----------------
    public async Task<ServiceResult<GroupDetailDto>> CreateAsync(GroupRequest req, Guid actorId, CancellationToken ct = default)
    {
        var bad = await ValidateAsync(req, Guid.Empty, ct);
        if (bad is not null) return ServiceResult<GroupDetailDto>.Fail(bad.ErrorCode!, bad.Message);

        var group = new Group();
        Apply(group, req);
        _db.Set<Group>().Add(group);
        AddSlots(group.Id, req);
        _db.AuditLogs.Add(Audit(actorId, "Group.Create", group.Id, group.Name));

        await _db.SaveChangesAsync(ct);
        return ServiceResult<GroupDetailDto>.Ok((await GetAsync(group.Id, ct))!);
    }

    public async Task<ServiceResult<GroupDetailDto>> UpdateAsync(Guid id, GroupRequest req, Guid actorId, CancellationToken ct = default)
    {
        var group = await _db.Set<Group>().Include(g => g.Slots).FirstOrDefaultAsync(g => g.Id == id, ct);
        if (group is null) return ServiceResult<GroupDetailDto>.Fail(ErrorCodes.NotFound, "المجموعة غير موجودة");

        var bad = await ValidateAsync(req, id, ct);
        if (bad is not null) return ServiceResult<GroupDetailDto>.Fail(bad.ErrorCode!, bad.Message);

        var count = await _db.Set<GroupStudent>().CountAsync(x => x.GroupId == id, ct);
        if (req.MaxStudents < count)
            return ServiceResult<GroupDetailDto>.Fail(ErrorCodes.ValidationFailed,
                $"عدد الطلاب الحالي ({count}) أكبر من السعة المحددة");

        Apply(group, req);
        _db.Set<GroupSlot>().RemoveRange(group.Slots.ToList()); // slots are replaced as a whole
        AddSlots(id, req);
        _db.AuditLogs.Add(Audit(actorId, "Group.Update", id, group.Name));

        await _db.SaveChangesAsync(ct);
        return ServiceResult<GroupDetailDto>.Ok((await GetAsync(id, ct))!);
    }

    public async Task<ServiceResult> DeleteAsync(Guid id, Guid actorId, CancellationToken ct = default)
    {
        var group = await _db.Set<Group>().FirstOrDefaultAsync(g => g.Id == id, ct);
        if (group is null) return ServiceResult.Fail(ErrorCodes.NotFound, "المجموعة غير موجودة");

        _db.Set<Group>().Remove(group); // students links + slots are removed by cascade
        _db.AuditLogs.Add(Audit(actorId, "Group.Delete", id, group.Name));
        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "لا يمكن حذف المجموعة لأنها مستخدمة في بيانات أخرى");
        }
        return ServiceResult.Ok();
    }

    // ---------------- students ----------------
    public async Task<ServiceResult> AddStudentsAsync(Guid groupId, IReadOnlyCollection<Guid> studentIds, Guid actorId, CancellationToken ct = default)
    {
        var ids = studentIds.Distinct().ToList();
        if (ids.Count == 0) return ServiceResult.Fail(ErrorCodes.ValidationFailed, "اختر طالباً واحداً على الأقل");

        var group = await _db.Set<Group>().FirstOrDefaultAsync(g => g.Id == groupId, ct);
        if (group is null) return ServiceResult.Fail(ErrorCodes.NotFound, "المجموعة غير موجودة");

        var students = await _db.Students.Where(s => ids.Contains(s.Id)).Select(s => new { s.Id, s.UserId }).ToListAsync(ct);
        if (students.Count != ids.Count) return ServiceResult.Fail(ErrorCodes.ValidationFailed, "بعض الطلاب المحددين غير موجودين");

        var userIds = students.Select(s => s.UserId).ToList();
        if (await _db.Users.AnyAsync(u => userIds.Contains(u.Id) && u.Status != AccountStatus.Approved, ct))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "لا يمكن إضافة طالب غير نشط (قيد المراجعة أو موقوف أو مرفوض) إلى مجموعة");

        var existing = await _db.Set<GroupStudent>()
            .Where(x => x.GroupId == groupId && ids.Contains(x.StudentId))
            .Select(x => x.StudentId).ToListAsync(ct);
        var toAdd = ids.Except(existing).ToList();
        if (toAdd.Count == 0) return ServiceResult.Ok(); // everyone is already in the group

        var current = await _db.Set<GroupStudent>().CountAsync(x => x.GroupId == groupId, ct);
        if (current + toAdd.Count > group.MaxStudents)
            return ServiceResult.Fail(ErrorCodes.ValidationFailed,
                $"السعة القصوى {group.MaxStudents} طالب، والمتاح حالياً {Math.Max(0, group.MaxStudents - current)}");

        foreach (var sid in toAdd)
            _db.Set<GroupStudent>().Add(new GroupStudent { GroupId = groupId, StudentId = sid });

        // Keep the roster of the group's upcoming classes in step with the group (classes that already started keep theirs).
        var now = _clock.GetUtcNow();
        var upcoming = await _db.Set<LiveClass>()
            .Where(c => c.GroupId == groupId && c.StartsAt > now && c.Status == LiveClassStatus.Scheduled)
            .Select(c => c.Id).ToListAsync(ct);
        if (upcoming.Count > 0)
        {
            var have = (await _db.Set<LiveClassStudent>()
                .Where(x => upcoming.Contains(x.LiveClassId) && toAdd.Contains(x.StudentId))
                .Select(x => new { x.LiveClassId, x.StudentId }).ToListAsync(ct))
                .Select(x => (x.LiveClassId, x.StudentId)).ToHashSet();
            foreach (var cid in upcoming)
                foreach (var sid in toAdd.Where(sid => !have.Contains((cid, sid))))
                    _db.Set<LiveClassStudent>().Add(new LiveClassStudent { LiveClassId = cid, StudentId = sid });
        }
        _db.AuditLogs.Add(Audit(actorId, "Group.AddStudents", groupId, $"{toAdd.Count} students"));

        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> RemoveStudentAsync(Guid groupId, Guid studentId, Guid actorId, CancellationToken ct = default)
    {
        var link = await _db.Set<GroupStudent>().FirstOrDefaultAsync(x => x.GroupId == groupId && x.StudentId == studentId, ct);
        if (link is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الطالب غير موجود في هذه المجموعة");

        _db.Set<GroupStudent>().Remove(link);

        // The student no longer belongs to the group: drop them from its upcoming classes so they stop seeing
        // the meeting link. Classes that already started stay untouched, so attendance history is preserved.
        var now = _clock.GetUtcNow();
        var future = await _db.Set<LiveClassStudent>()
            .Where(x => x.StudentId == studentId && x.LiveClass.GroupId == groupId
                        && x.LiveClass.StartsAt > now && x.LiveClass.Status == LiveClassStatus.Scheduled)
            .ToListAsync(ct);
        _db.Set<LiveClassStudent>().RemoveRange(future);

        _db.AuditLogs.Add(Audit(actorId, "Group.RemoveStudent", groupId, $"student {studentId}"));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    // ---------------- helpers ----------------
    private async Task<ServiceResult?> ValidateAsync(GroupRequest req, Guid selfId, CancellationToken ct)
    {
        var name = req.Name.Trim();
        if (await _db.Set<Group>().AnyAsync(g => g.Name == name && g.Id != selfId, ct))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "اسم المجموعة مستخدم بالفعل");

        if (!await _db.Set<Grade>().AnyAsync(g => g.Id == req.GradeId, ct))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "الصف المحدد غير موجود");
        if (!await _db.Set<Subject>().AnyAsync(s => s.Id == req.SubjectId, ct))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "المادة المحددة غير موجودة");
        if (!await _db.Set<GradeSubject>().AnyAsync(l => l.GradeId == req.GradeId && l.SubjectId == req.SubjectId, ct))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "المادة غير مرتبطة بهذا الصف (اربطها من صفحة الصفوف والمواد)");

        if (req.Slots.GroupBy(s => (s.Day, s.StartTime)).Any(g => g.Count() > 1))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "يوجد موعدان متطابقان في الجدول");

        return null;
    }

    private static void Apply(Group g, GroupRequest req)
    {
        g.Name = req.Name.Trim();
        g.Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim();
        g.GradeId = req.GradeId;
        g.SubjectId = req.SubjectId;
        g.Mode = req.Mode;
        g.MaxStudents = req.MaxStudents;
        g.Price = req.Price;
        g.Status = req.Status;
    }

    private void AddSlots(Guid groupId, GroupRequest req)
    {
        foreach (var s in req.Slots)
            _db.Set<GroupSlot>().Add(new GroupSlot
            {
                GroupId = groupId, Day = s.Day, StartTime = s.StartTime, DurationMinutes = s.DurationMinutes
            });
    }

    // Saudi week order: Saturday first.
    private static int DayRank(DayOfWeek d) => ((int)d + 1) % 7;

    private static IReadOnlyList<GroupSlotDto> OrderSlots(IEnumerable<GroupSlotDto> slots) =>
        slots.OrderBy(s => DayRank(s.Day)).ThenBy(s => s.StartTime).ToList();

    private static AuditLog Audit(Guid actorId, string action, Guid entityId, string? details) => new()
    {
        ActorUserId = actorId, Action = action, EntityType = "Group",
        EntityId = entityId.ToString(), Details = details
    };
}

using EducationPlatform.Application.Common;
using EducationPlatform.Application.Courses;
using EducationPlatform.Application.Storage;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Courses;

public class CourseService : ICourseService
{
    private readonly AppDbContext _db;
    private readonly IFileStorage _files;

    public CourseService(AppDbContext db, IFileStorage files)
    {
        _db = db; _files = files;
    }

    // ---------------- courses ----------------
    private IQueryable<Course> Filter(Guid? gradeId, Guid? subjectId, bool? published, string? search)
    {
        var q = _db.Set<Course>().AsNoTracking().AsQueryable();
        if (gradeId.HasValue) { var v = gradeId.Value; q = q.Where(c => c.GradeId == v); }
        if (subjectId.HasValue) { var v = subjectId.Value; q = q.Where(c => c.SubjectId == v); }
        if (published.HasValue) { var v = published.Value; q = q.Where(c => c.IsPublished == v); }
        if (!string.IsNullOrWhiteSpace(search)) { var t = search.Trim(); q = q.Where(c => c.Title.Contains(t)); }
        return q;
    }

    public Task<IReadOnlyList<CourseListItemDto>> ListAsync(
        Guid? gradeId, Guid? subjectId, bool? published, string? search, CancellationToken ct = default) =>
        QueryAsync(gradeId, subjectId, published, search, 0, null, ct);

    public async Task<(IReadOnlyList<CourseListItemDto> Items, int Total)> PageAsync(
        Guid? gradeId, Guid? subjectId, bool? published, string? search, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var total = await Filter(gradeId, subjectId, published, search).CountAsync(ct);
        return (await QueryAsync(gradeId, subjectId, published, search, (page - 1) * pageSize, pageSize, ct), total);
    }

    private async Task<IReadOnlyList<CourseListItemDto>> QueryAsync(
        Guid? gradeId, Guid? subjectId, bool? published, string? search, int skip, int? take, CancellationToken ct)
    {
        var ordered = Filter(gradeId, subjectId, published, search).OrderByDescending(c => c.CreatedAt).ThenBy(c => c.Id);
        var paged = take is null ? ordered : ordered.Skip(skip).Take(take.Value);
        return await paged
            .Select(c => new CourseListItemDto(
                c.Id, c.Title, c.GradeId, c.Grade.Name, c.SubjectId, c.Subject.Name,
                c.StartDate, c.EndDate, c.IsPublished,
                c.Modules.Count, c.Modules.SelectMany(m => m.Lessons).Count(), c.Enrollments.Count, c.Access))
            .ToListAsync(ct);
    }

    public async Task<CourseDetailDto?> GetAsync(Guid id, CancellationToken ct = default)
    {
        var c = await _db.Set<Course>().AsNoTracking().AsSplitQuery()
            .Include(x => x.Grade).Include(x => x.Subject)
            .Include(x => x.Modules).ThenInclude(m => m.Lessons)
            .FirstOrDefaultAsync(x => x.Id == id, ct);
        if (c is null) return null;

        var lessonIds = c.Modules.SelectMany(m => m.Lessons).Select(l => l.Id).ToList();
        var attachmentCounts = await _db.Set<LessonAttachment>().AsNoTracking()
            .Where(a => lessonIds.Contains(a.LessonId))
            .GroupBy(a => a.LessonId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, ct);
        var enrolled = await _db.Set<Enrollment>().CountAsync(e => e.CourseId == id, ct);

        var modules = c.Modules.OrderBy(m => m.SortOrder).Select(m => new ModuleDto(
            m.Id, m.Title, m.Description, m.SortOrder,
            m.Lessons.OrderBy(l => l.SortOrder).Select(l => new LessonSummaryDto(
                l.Id, l.Title, l.Type, l.IsPublished, l.SortOrder,
                attachmentCounts.GetValueOrDefault(l.Id, 0))).ToList())).ToList();

        return new CourseDetailDto(c.Id, c.Title, c.Description, c.GradeId, c.Grade.Name, c.SubjectId, c.Subject.Name,
            c.StartDate, c.EndDate, c.IsPublished, enrolled, c.CreatedAt, modules, c.Access);
    }

    public async Task<ServiceResult<CourseDetailDto>> CreateAsync(CourseRequest req, Guid actorId, CancellationToken ct = default)
    {
        var bad = await ValidateAsync(req, ct);
        if (bad is not null) return ServiceResult<CourseDetailDto>.Fail(bad.ErrorCode!, bad.Message);

        var course = new Course();
        Apply(course, req);
        _db.Set<Course>().Add(course);
        _db.AuditLogs.Add(Audit(actorId, "Course.Create", "Course", course.Id, course.Title));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<CourseDetailDto>.Ok((await GetAsync(course.Id, ct))!);
    }

    public async Task<ServiceResult<CourseDetailDto>> UpdateAsync(Guid id, CourseRequest req, Guid actorId, CancellationToken ct = default)
    {
        var course = await _db.Set<Course>().FirstOrDefaultAsync(c => c.Id == id, ct);
        if (course is null) return ServiceResult<CourseDetailDto>.Fail(ErrorCodes.NotFound, "الكورس غير موجود");

        var bad = await ValidateAsync(req, ct);
        if (bad is not null) return ServiceResult<CourseDetailDto>.Fail(bad.ErrorCode!, bad.Message);

        Apply(course, req);
        _db.AuditLogs.Add(Audit(actorId, "Course.Update", "Course", id, course.Title));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<CourseDetailDto>.Ok((await GetAsync(id, ct))!);
    }

    public async Task<ServiceResult> SetPublishedAsync(Guid id, bool isPublished, Guid actorId, CancellationToken ct = default)
    {
        var course = await _db.Set<Course>().FirstOrDefaultAsync(c => c.Id == id, ct);
        if (course is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الكورس غير موجود");

        course.IsPublished = isPublished;
        _db.AuditLogs.Add(Audit(actorId, isPublished ? "Course.Publish" : "Course.Unpublish", "Course", id, course.Title));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> DeleteAsync(Guid id, Guid actorId, CancellationToken ct = default)
    {
        var course = await _db.Set<Course>().FirstOrDefaultAsync(c => c.Id == id, ct);
        if (course is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الكورس غير موجود");

        var stored = await _db.Set<LessonAttachment>()
            .Where(a => a.Lesson.Module.CourseId == id).Select(a => a.StoredName).ToListAsync(ct);

        _db.Set<Course>().Remove(course); // modules, lessons, attachments, enrollments go by cascade
        _db.AuditLogs.Add(Audit(actorId, "Course.Delete", "Course", id, course.Title));
        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "لا يمكن حذف الكورس لأنه مستخدم في بيانات أخرى");
        }
        await DeleteFilesAsync(stored, ct);
        return ServiceResult.Ok();
    }

    // ---------------- modules ----------------
    public async Task<ServiceResult<ModuleDto>> CreateModuleAsync(Guid courseId, ModuleRequest req, Guid actorId, CancellationToken ct = default)
    {
        if (!await _db.Set<Course>().AnyAsync(c => c.Id == courseId, ct))
            return ServiceResult<ModuleDto>.Fail(ErrorCodes.NotFound, "الكورس غير موجود");

        var next = (await _db.Set<CourseModule>().Where(m => m.CourseId == courseId).MaxAsync(m => (int?)m.SortOrder, ct) ?? 0) + 1;
        var module = new CourseModule
        {
            CourseId = courseId, Title = req.Title.Trim(), Description = Clean(req.Description), SortOrder = next
        };
        _db.Set<CourseModule>().Add(module);
        _db.AuditLogs.Add(Audit(actorId, "Module.Create", "CourseModule", module.Id, module.Title));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<ModuleDto>.Ok(new ModuleDto(module.Id, module.Title, module.Description, module.SortOrder, new List<LessonSummaryDto>()));
    }

    public async Task<ServiceResult<ModuleDto>> UpdateModuleAsync(Guid moduleId, ModuleRequest req, Guid actorId, CancellationToken ct = default)
    {
        var module = await _db.Set<CourseModule>().FirstOrDefaultAsync(m => m.Id == moduleId, ct);
        if (module is null) return ServiceResult<ModuleDto>.Fail(ErrorCodes.NotFound, "الوحدة غير موجودة");

        module.Title = req.Title.Trim();
        module.Description = Clean(req.Description);
        _db.AuditLogs.Add(Audit(actorId, "Module.Update", "CourseModule", moduleId, module.Title));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<ModuleDto>.Ok(new ModuleDto(module.Id, module.Title, module.Description, module.SortOrder, new List<LessonSummaryDto>()));
    }

    public async Task<ServiceResult> DeleteModuleAsync(Guid moduleId, Guid actorId, CancellationToken ct = default)
    {
        var module = await _db.Set<CourseModule>().FirstOrDefaultAsync(m => m.Id == moduleId, ct);
        if (module is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الوحدة غير موجودة");

        var stored = await _db.Set<LessonAttachment>()
            .Where(a => a.Lesson.ModuleId == moduleId).Select(a => a.StoredName).ToListAsync(ct);

        _db.Set<CourseModule>().Remove(module);
        _db.AuditLogs.Add(Audit(actorId, "Module.Delete", "CourseModule", moduleId, module.Title));
        await _db.SaveChangesAsync(ct);
        await DeleteFilesAsync(stored, ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> ReorderModulesAsync(Guid courseId, IReadOnlyList<Guid> orderedIds, Guid actorId, CancellationToken ct = default)
    {
        if (!await _db.Set<Course>().AnyAsync(c => c.Id == courseId, ct))
            return ServiceResult.Fail(ErrorCodes.NotFound, "الكورس غير موجود");

        var modules = await _db.Set<CourseModule>().Where(m => m.CourseId == courseId).ToListAsync(ct);
        if (!OrderingHelper.Apply(modules, orderedIds, m => m.Id, (m, i) => m.SortOrder = i))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "قائمة الترتيب غير مطابقة لوحدات الكورس");

        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    // ---------------- enrollments ----------------
    public async Task<IReadOnlyList<EnrolledStudentDto>> ListStudentsAsync(Guid courseId, CancellationToken ct = default)
    {
        var rows = await _db.Set<Enrollment>().AsNoTracking()
            .Where(e => e.CourseId == courseId)
            .Select(e => new
            {
                e.StudentId, e.Student.FullName, e.Student.UserId,
                GradeName = e.Student.Grade == null ? null : e.Student.Grade.Name,
                e.EnrolledAt
            })
            .ToListAsync(ct);

        var userIds = rows.Select(r => r.UserId).ToList();
        var users = await _db.Users.AsNoTracking()
            .Where(u => userIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, u => (Email: u.Email ?? "", u.Status), ct);

        return rows.OrderBy(r => r.FullName).Select(r =>
        {
            users.TryGetValue(r.UserId, out var u);
            return new EnrolledStudentDto(r.StudentId, r.FullName, u.Email ?? "", r.GradeName, u.Status, r.EnrolledAt);
        }).ToList();
    }

    public Task<ServiceResult> EnrollStudentsAsync(Guid courseId, IReadOnlyCollection<Guid> studentIds, Guid actorId, CancellationToken ct = default) =>
        AddEnrollmentsAsync(courseId, studentIds.Distinct().ToList(), actorId, "Course.EnrollStudents", requireAllApproved: true, ct);

    public async Task<ServiceResult> EnrollGroupAsync(Guid courseId, Guid groupId, Guid actorId, CancellationToken ct = default)
    {
        if (!await _db.Set<Group>().AnyAsync(g => g.Id == groupId, ct))
            return ServiceResult.Fail(ErrorCodes.NotFound, "المجموعة غير موجودة");

        // Only active students of the group are enrolled; the others are skipped silently.
        var ids = await (from gs in _db.Set<GroupStudent>()
                         join s in _db.Students on gs.StudentId equals s.Id
                         join u in _db.Users on s.UserId equals u.Id
                         where gs.GroupId == groupId && u.Status == AccountStatus.Approved
                         select s.Id).ToListAsync(ct);
        if (ids.Count == 0) return ServiceResult.Fail(ErrorCodes.ValidationFailed, "لا يوجد طلاب نشطون في هذه المجموعة");

        return await AddEnrollmentsAsync(courseId, ids, actorId, "Course.EnrollGroup", requireAllApproved: false, ct);
    }

    public async Task<ServiceResult> UnenrollAsync(Guid courseId, Guid studentId, Guid actorId, CancellationToken ct = default)
    {
        var e = await _db.Set<Enrollment>().FirstOrDefaultAsync(x => x.CourseId == courseId && x.StudentId == studentId, ct);
        if (e is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الطالب غير مسجل في هذا الكورس");

        _db.Set<Enrollment>().Remove(e);
        _db.AuditLogs.Add(Audit(actorId, "Course.Unenroll", "Course", courseId, $"student {studentId}"));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    private async Task<ServiceResult> AddEnrollmentsAsync(Guid courseId, List<Guid> ids, Guid actorId, string action,
        bool requireAllApproved, CancellationToken ct)
    {
        if (ids.Count == 0) return ServiceResult.Fail(ErrorCodes.ValidationFailed, "اختر طالباً واحداً على الأقل");
        if (!await _db.Set<Course>().AnyAsync(c => c.Id == courseId, ct))
            return ServiceResult.Fail(ErrorCodes.NotFound, "الكورس غير موجود");

        var students = await _db.Students.Where(s => ids.Contains(s.Id)).Select(s => new { s.Id, s.UserId }).ToListAsync(ct);
        if (students.Count != ids.Count) return ServiceResult.Fail(ErrorCodes.ValidationFailed, "بعض الطلاب المحددين غير موجودين");

        if (requireAllApproved)
        {
            var userIds = students.Select(s => s.UserId).ToList();
            if (await _db.Users.AnyAsync(u => userIds.Contains(u.Id) && u.Status != AccountStatus.Approved, ct))
                return ServiceResult.Fail(ErrorCodes.ValidationFailed, "لا يمكن تسجيل طالب غير نشط (قيد المراجعة أو موقوف أو مرفوض) في كورس");
        }

        var existing = await _db.Set<Enrollment>()
            .Where(e => e.CourseId == courseId && ids.Contains(e.StudentId))
            .Select(e => e.StudentId).ToListAsync(ct);
        var toAdd = ids.Except(existing).ToList();
        if (toAdd.Count == 0) return ServiceResult.Ok();

        foreach (var sid in toAdd)
            _db.Set<Enrollment>().Add(new Enrollment { CourseId = courseId, StudentId = sid });
        _db.AuditLogs.Add(Audit(actorId, action, "Course", courseId, $"{toAdd.Count} students"));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    // ---------------- helpers ----------------
    private async Task<ServiceResult?> ValidateAsync(CourseRequest req, CancellationToken ct)
    {
        if (req.StartDate.HasValue && req.EndDate.HasValue && req.EndDate < req.StartDate)
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "تاريخ النهاية يجب ألا يسبق تاريخ البداية");
        if (!await _db.Set<Grade>().AnyAsync(g => g.Id == req.GradeId, ct))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "الصف المحدد غير موجود");
        if (!await _db.Set<Subject>().AnyAsync(s => s.Id == req.SubjectId, ct))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "المادة المحددة غير موجودة");
        if (!await _db.Set<GradeSubject>().AnyAsync(l => l.GradeId == req.GradeId && l.SubjectId == req.SubjectId, ct))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "المادة غير مرتبطة بهذا الصف (اربطها من صفحة الصفوف والمواد)");
        return null;
    }

    private static void Apply(Course c, CourseRequest req)
    {
        c.Title = req.Title.Trim();
        c.Description = Clean(req.Description);
        c.GradeId = req.GradeId;
        c.SubjectId = req.SubjectId;
        c.StartDate = req.StartDate;
        c.EndDate = req.EndDate;
        c.IsPublished = req.IsPublished;
        c.Access = Enum.IsDefined(req.Access) ? req.Access : CourseAccess.Enrolled;
    }

    private async Task DeleteFilesAsync(IEnumerable<string> storedNames, CancellationToken ct)
    {
        foreach (var name in storedNames)
        {
            try { await _files.DeleteAsync(name, ct); }
            catch { /* best effort: an orphaned file is harmless, a failed request is not */ }
        }
    }

    private static string? Clean(string? v) => string.IsNullOrWhiteSpace(v) ? null : v.Trim();

    private static AuditLog Audit(Guid actorId, string action, string type, Guid entityId, string? details) => new()
    {
        ActorUserId = actorId, Action = action, EntityType = type, EntityId = entityId.ToString(), Details = details
    };
}

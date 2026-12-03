using EducationPlatform.Application.Common;
using EducationPlatform.Application.Courses;
using EducationPlatform.Application.Portal;
using EducationPlatform.Application.Storage;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Portal;

public class StudentPortalService : IStudentPortalService
{
    // Types a browser can show safely inline (no html / svg / scripts are ever allowed to be uploaded).
    private static readonly HashSet<string> Viewable = new() { "application/pdf", "image/png", "image/jpeg", "text/plain" };

    private const string NotFoundMessage = "المحتوى غير موجود أو غير متاح لك";

    private readonly AppDbContext _db;
    private readonly IFileStorage _files;

    public StudentPortalService(AppDbContext db, IFileStorage files)
    {
        _db = db; _files = files;
    }

    public async Task<ServiceResult<PortalProfileDto>> GetProfileAsync(Guid userId, CancellationToken ct = default)
    {
        var s = await _db.Students.AsNoTracking()
            .Where(x => x.UserId == userId)
            .Select(x => new
            {
                x.FullName,
                GradeName = x.Grade == null ? null : x.Grade.Name,
                YearName = x.AcademicYear == null ? null : x.AcademicYear.Name
            })
            .FirstOrDefaultAsync(ct);
        if (s is null) return ServiceResult<PortalProfileDto>.Fail(ErrorCodes.NotFound, "حساب الطالب غير موجود");

        var email = await _db.Users.AsNoTracking().Where(u => u.Id == userId).Select(u => u.Email).FirstOrDefaultAsync(ct);
        return ServiceResult<PortalProfileDto>.Ok(new PortalProfileDto(s.FullName, email ?? "", s.GradeName, s.YearName));
    }

    public async Task<ServiceResult<IReadOnlyList<PortalCourseDto>>> ListCoursesAsync(Guid userId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<IReadOnlyList<PortalCourseDto>>.Fail(ErrorCodes.NotFound, "حساب الطالب غير موجود");

        // Enrolled courses, plus every published course the teacher opened to all registered students or to everyone.
        var enrolledIds = await _db.Set<Enrollment>().AsNoTracking()
            .Where(e => e.StudentId == sid).Select(e => e.CourseId).ToListAsync(ct);

        var rows = await _db.Set<Course>().AsNoTracking()
            .Where(c => c.IsPublished && (c.Access != CourseAccess.Enrolled || enrolledIds.Contains(c.Id)))
            .Select(c => new
            {
                c.Id, c.Title, c.Description,
                Subject = c.Subject.Name, Grade = c.Grade.Name,
                c.StartDate, c.EndDate, c.Access,
                Lessons = c.Modules.SelectMany(m => m.Lessons).Count(l => l.IsPublished)
            })
            .ToListAsync(ct);

        var completed = await _db.Set<LessonProgress>().AsNoTracking()
            .Where(p => p.StudentId == sid && p.Lesson.IsPublished)
            .GroupBy(p => p.Lesson.Module.CourseId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, ct);

        IReadOnlyList<PortalCourseDto> list = rows
            .OrderBy(r => r.Title)
            .Select(r => new PortalCourseDto(r.Id, r.Title, r.Description, r.Subject, r.Grade, r.StartDate, r.EndDate,
                r.Lessons, completed.GetValueOrDefault(r.Id, 0), r.Access, enrolledIds.Contains(r.Id)))
            .ToList();
        return ServiceResult<IReadOnlyList<PortalCourseDto>>.Ok(list);
    }

    public async Task<ServiceResult<PortalCourseDetailDto>> GetCourseAsync(Guid userId, Guid courseId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null || !await CanSeeCourseAsync(sid.Value, courseId, ct))
            return ServiceResult<PortalCourseDetailDto>.Fail(ErrorCodes.NotFound, NotFoundMessage);

        var c = await _db.Set<Course>().AsNoTracking().AsSplitQuery()
            .Include(x => x.Grade).Include(x => x.Subject)
            .Include(x => x.Modules).ThenInclude(m => m.Lessons)
            .FirstAsync(x => x.Id == courseId, ct);
        var isEnrolled = await _db.Set<Enrollment>().AnyAsync(e => e.StudentId == sid && e.CourseId == courseId, ct);

        var published = c.Modules.SelectMany(m => m.Lessons).Where(l => l.IsPublished).Select(l => l.Id).ToList();

        var done = (await _db.Set<LessonProgress>().AsNoTracking()
            .Where(p => p.StudentId == sid && published.Contains(p.LessonId))
            .Select(p => p.LessonId).ToListAsync(ct)).ToHashSet();

        var attachmentCounts = await _db.Set<LessonAttachment>().AsNoTracking()
            .Where(a => published.Contains(a.LessonId))
            .GroupBy(a => a.LessonId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, ct);

        // Draft lessons never leave the server; modules with no published lesson are hidden too.
        var modules = c.Modules.OrderBy(m => m.SortOrder)
            .Select(m => new PortalModuleDto(m.Id, m.Title, m.Description,
                m.Lessons.Where(l => l.IsPublished).OrderBy(l => l.SortOrder)
                    .Select(l => new PortalLessonSummaryDto(l.Id, l.Title, l.Type, l.VideoDurationMinutes,
                        done.Contains(l.Id), attachmentCounts.GetValueOrDefault(l.Id, 0)))
                    .ToList()))
            .Where(m => m.Lessons.Count > 0)
            .ToList();

        return ServiceResult<PortalCourseDetailDto>.Ok(new PortalCourseDetailDto(
            c.Id, c.Title, c.Description, c.Subject.Name, c.Grade.Name, c.StartDate, c.EndDate,
            published.Count, done.Count, modules, c.Access, isEnrolled));
    }

    public async Task<ServiceResult<PortalLessonDto>> GetLessonAsync(Guid userId, Guid lessonId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<PortalLessonDto>.Fail(ErrorCodes.NotFound, NotFoundMessage);

        var l = await AccessibleLessons(sid.Value).AsNoTracking()
            .Include(x => x.Module).ThenInclude(m => m.Course)
            .Include(x => x.Attachments)
            .FirstOrDefaultAsync(x => x.Id == lessonId, ct);
        if (l is null) return ServiceResult<PortalLessonDto>.Fail(ErrorCodes.NotFound, NotFoundMessage);

        var courseId = l.Module.CourseId;
        var order = await _db.Set<Lesson>().AsNoTracking()
            .Where(x => x.Module.CourseId == courseId && x.IsPublished)
            .OrderBy(x => x.Module.SortOrder).ThenBy(x => x.SortOrder)
            .Select(x => x.Id).ToListAsync(ct);
        var idx = order.IndexOf(lessonId);

        var completed = await _db.Set<LessonProgress>().AnyAsync(p => p.StudentId == sid && p.LessonId == lessonId, ct);

        var attachments = l.Attachments.OrderBy(a => a.CreatedAt)
            .Select(a => new PortalAttachmentDto(a.Id, a.FileName, a.SizeBytes, a.AllowDownload, Viewable.Contains(a.ContentType)))
            .ToList();

        return ServiceResult<PortalLessonDto>.Ok(new PortalLessonDto(
            l.Id, courseId, l.Module.Course.Title, l.Title, l.Type, l.VideoUrl, l.VideoDurationMinutes,
            l.ExternalUrl, l.TextContent, completed, attachments,
            idx > 0 ? order[idx - 1] : null,
            idx >= 0 && idx < order.Count - 1 ? order[idx + 1] : null));
    }

    public async Task<ServiceResult> SetCompletedAsync(Guid userId, Guid lessonId, bool completed, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null || !await AccessibleLessons(sid.Value).AnyAsync(x => x.Id == lessonId, ct))
            return ServiceResult.Fail(ErrorCodes.NotFound, NotFoundMessage);

        var row = await _db.Set<LessonProgress>().FirstOrDefaultAsync(p => p.StudentId == sid && p.LessonId == lessonId, ct);
        if (completed && row is null)
            _db.Set<LessonProgress>().Add(new LessonProgress { StudentId = sid.Value, LessonId = lessonId });
        else if (!completed && row is not null)
            _db.Set<LessonProgress>().Remove(row);
        else
            return ServiceResult.Ok(); // already in the requested state

        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<AttachmentFile>> OpenAttachmentAsync(Guid userId, Guid attachmentId, bool download, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<AttachmentFile>.Fail(ErrorCodes.NotFound, NotFoundMessage);

        var att = await _db.Set<LessonAttachment>().AsNoTracking().FirstOrDefaultAsync(a => a.Id == attachmentId, ct);
        if (att is null || !await AccessibleLessons(sid.Value).AnyAsync(l => l.Id == att.LessonId, ct))
            return ServiceResult<AttachmentFile>.Fail(ErrorCodes.NotFound, NotFoundMessage);

        // Download needs the teacher's permission. Viewing in the browser is limited to safe, viewable types.
        if (download && !att.AllowDownload)
            return ServiceResult<AttachmentFile>.Fail(ErrorCodes.Forbidden, "المدرس لم يسمح بتنزيل هذا الملف");
        if (!download && !Viewable.Contains(att.ContentType))
            return ServiceResult<AttachmentFile>.Fail(ErrorCodes.Forbidden, "هذا النوع من الملفات لا يمكن عرضه، يمكنك تنزيله إن كان مسموحاً");

        try
        {
            return ServiceResult<AttachmentFile>.Ok(new AttachmentFile(att.FileName, att.ContentType, _files.OpenRead(att.StoredName)));
        }
        catch (FileNotFoundException)
        {
            return ServiceResult<AttachmentFile>.Fail(ErrorCodes.NotFound, "الملف غير متوفر حالياً");
        }
    }

    // ---------------- access rules (server-side, rule #4 / #5 / #12) ----------------
    private async Task<Guid?> StudentIdAsync(Guid userId, CancellationToken ct) =>
        await _db.Students.AsNoTracking().Where(s => s.UserId == userId).Select(s => (Guid?)s.Id).FirstOrDefaultAsync(ct);

    /// Published course that is enrolled-in, or that the teacher opened to registered students / everyone.
    private Task<bool> CanSeeCourseAsync(Guid studentId, Guid courseId, CancellationToken ct) =>
        _db.Set<Course>().AnyAsync(c => c.Id == courseId && c.IsPublished &&
            (c.Access != CourseAccess.Enrolled || c.Enrollments.Any(e => e.StudentId == studentId)), ct);

    /// Published lessons of courses the student may see (see CanSeeCourseAsync).
    private IQueryable<Lesson> AccessibleLessons(Guid studentId) =>
        _db.Set<Lesson>().Where(l => l.IsPublished && l.Module.Course.IsPublished &&
            (l.Module.Course.Access != CourseAccess.Enrolled ||
             l.Module.Course.Enrollments.Any(e => e.StudentId == studentId)));
}

using EducationPlatform.Application.Notifications;
using EducationPlatform.Application.Assignments;
using EducationPlatform.Application.Common;
using EducationPlatform.Application.Storage;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Persistence;
using EducationPlatform.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Assignments;

public class AssignmentService : IAssignmentService
{
    private const long MaxFileBytes = 25L * 1024 * 1024;
    private const int MaxAttachments = 10;

    private readonly AppDbContext _db;
    private readonly IFileStorage _files;
    private readonly TimeProvider _clock;
    private readonly INotifier _notify;

    public AssignmentService(AppDbContext db, IFileStorage files, TimeProvider clock, INotifier notify)
    {
        _db = db; _files = files; _clock = clock; _notify = notify;
    }

    private Task NotifyPublishedAsync(Assignment a, CancellationToken ct) =>
        _notify.NotifyAudienceAsync(a.GroupId, a.CourseId, NotificationType.AssignmentPublished,
            "واجب جديد: " + a.Title, null, $"/student/assignments/{a.Id}", ct);

    // ---------------- assignments ----------------
    private IQueryable<Assignment> Filter(Guid? groupId, Guid? courseId)
    {
        var q = _db.Set<Assignment>().AsNoTracking().AsQueryable();
        if (groupId is not null) q = q.Where(a => a.GroupId == groupId);
        if (courseId is not null) q = q.Where(a => a.CourseId == courseId);
        return q;
    }

    public Task<IReadOnlyList<AssignmentListItemDto>> ListAsync(Guid? groupId, Guid? courseId, CancellationToken ct = default) =>
        QueryAsync(groupId, courseId, 0, null, ct);

    public async Task<(IReadOnlyList<AssignmentListItemDto> Items, int Total)> PageAsync(Guid? groupId, Guid? courseId, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var total = await Filter(groupId, courseId).CountAsync(ct);
        return (await QueryAsync(groupId, courseId, (page - 1) * pageSize, pageSize, ct), total);
    }

    private async Task<IReadOnlyList<AssignmentListItemDto>> QueryAsync(Guid? groupId, Guid? courseId, int skip, int? take, CancellationToken ct)
    {
        var ordered = Filter(groupId, courseId).OrderByDescending(a => a.DueAt).ThenBy(a => a.Id);
        var paged = take is null ? ordered : ordered.Skip(skip).Take(take.Value);
        var rows = await paged
            .Select(a => new
            {
                a.Id, a.Title, a.GroupId, GroupName = a.Group == null ? null : a.Group.Name,
                a.CourseId, CourseTitle = a.Course == null ? null : a.Course.Title,
                a.DueAt, a.MaxScore, a.IsPublished
            })
            .ToListAsync(ct);

        var ids = rows.Select(r => r.Id).ToList();
        var subs = await _db.Set<Submission>().AsNoTracking()
            .Where(s => ids.Contains(s.AssignmentId))
            .Select(s => new { s.AssignmentId, s.StudentId, Graded = s.GradedAt != null })
            .ToListAsync(ct);

        var result = new List<AssignmentListItemDto>();
        foreach (var r in rows)
        {
            var audience = await AudienceIdsAsync(r.GroupId, r.CourseId, ct);
            var mine = subs.Where(s => s.AssignmentId == r.Id).ToList();
            audience.UnionWith(mine.Select(s => s.StudentId));
            result.Add(new AssignmentListItemDto(
                r.Id, r.Title, r.GroupId, r.GroupName, r.CourseId, r.CourseTitle,
                r.DueAt, r.MaxScore, r.IsPublished,
                audience.Count, mine.Count, mine.Count(s => s.Graded)));
        }
        return result;
    }

    public async Task<ServiceResult<AssignmentDetailDto>> GetAsync(Guid id, CancellationToken ct = default)
    {
        var dto = await LoadDetailAsync(id, ct);
        return dto is null
            ? ServiceResult<AssignmentDetailDto>.Fail(ErrorCodes.NotFound, "الواجب غير موجود")
            : ServiceResult<AssignmentDetailDto>.Ok(dto);
    }

    public async Task<ServiceResult<AssignmentDetailDto>> CreateAsync(AssignmentRequest req, Guid actorId, CancellationToken ct = default)
    {
        var bad = Validate(req);
        if (bad is not null) return ServiceResult<AssignmentDetailDto>.Fail(ErrorCodes.ValidationFailed, bad);

        if (req.GroupId is not null && !await _db.Set<Group>().AnyAsync(g => g.Id == req.GroupId, ct))
            return ServiceResult<AssignmentDetailDto>.Fail(ErrorCodes.NotFound, "المجموعة غير موجودة");
        if (req.CourseId is not null && !await _db.Set<Course>().AnyAsync(c => c.Id == req.CourseId, ct))
            return ServiceResult<AssignmentDetailDto>.Fail(ErrorCodes.NotFound, "الكورس غير موجود");

        var a = new Assignment
        {
            Title = req.Title.Trim(),
            Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim(),
            GroupId = req.GroupId, CourseId = req.CourseId,
            DueAt = req.DueAt.ToUniversalTime(), MaxScore = req.MaxScore, IsPublished = req.IsPublished
        };
        _db.Set<Assignment>().Add(a);
        _db.AuditLogs.Add(Audit(actorId, "Assignment.Create", a.Id, a.Title));
        await _db.SaveChangesAsync(ct);
        if (a.IsPublished) await NotifyPublishedAsync(a, ct);
        return ServiceResult<AssignmentDetailDto>.Ok((await LoadDetailAsync(a.Id, ct))!);
    }

    public async Task<ServiceResult<AssignmentDetailDto>> UpdateAsync(Guid id, AssignmentRequest req, Guid actorId, CancellationToken ct = default)
    {
        var a = await _db.Set<Assignment>().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (a is null) return ServiceResult<AssignmentDetailDto>.Fail(ErrorCodes.NotFound, "الواجب غير موجود");

        // The target (group / course) is fixed at creation, so submissions never end up attached to the wrong audience.
        var bad = Validate(req with { GroupId = a.GroupId, CourseId = a.CourseId });
        if (bad is not null) return ServiceResult<AssignmentDetailDto>.Fail(ErrorCodes.ValidationFailed, bad);

        var highest = await _db.Set<Submission>().Where(s => s.AssignmentId == id && s.Score != null)
            .MaxAsync(s => (decimal?)s.Score, ct);
        if (highest is not null && req.MaxScore < highest)
            return ServiceResult<AssignmentDetailDto>.Fail(ErrorCodes.ValidationFailed,
                $"الدرجة العظمى لا يمكن أن تقل عن أعلى درجة مرصودة ({highest:0.##})");

        a.Title = req.Title.Trim();
        a.Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim();
        a.DueAt = req.DueAt.ToUniversalTime();
        a.MaxScore = req.MaxScore;
        var wasPublished = a.IsPublished;
        a.IsPublished = req.IsPublished;
        _db.AuditLogs.Add(Audit(actorId, "Assignment.Update", id, a.Title));
        await _db.SaveChangesAsync(ct);
        if (!wasPublished && a.IsPublished) await NotifyPublishedAsync(a, ct);
        return ServiceResult<AssignmentDetailDto>.Ok((await LoadDetailAsync(id, ct))!);
    }

    public async Task<ServiceResult> SetPublishedAsync(Guid id, bool isPublished, Guid actorId, CancellationToken ct = default)
    {
        var a = await _db.Set<Assignment>().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (a is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الواجب غير موجود");
        var wasPublished = a.IsPublished;
        a.IsPublished = isPublished;
        _db.AuditLogs.Add(Audit(actorId, isPublished ? "Assignment.Publish" : "Assignment.Unpublish", id, a.Title));
        await _db.SaveChangesAsync(ct);
        if (!wasPublished && isPublished) await NotifyPublishedAsync(a, ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> DeleteAsync(Guid id, Guid actorId, CancellationToken ct = default)
    {
        var a = await _db.Set<Assignment>().Include(x => x.Attachments).Include(x => x.Submissions).ThenInclude(s => s.Files)
            .AsSplitQuery().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (a is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الواجب غير موجود");

        var stored = a.Attachments.Select(f => f.StoredName)
            .Concat(a.Submissions.SelectMany(s => s.Files).Select(f => f.StoredName)).ToList();

        _db.Set<Assignment>().Remove(a);
        _db.AuditLogs.Add(Audit(actorId, "Assignment.Delete", id, a.Title));
        await _db.SaveChangesAsync(ct);
        await DeleteFilesAsync(stored);
        return ServiceResult.Ok();
    }

    // ---------------- attachments ----------------
    public async Task<ServiceResult<FileDto>> UploadAttachmentAsync(Guid assignmentId, NewFile file, Guid actorId, CancellationToken ct = default)
    {
        if (!await _db.Set<Assignment>().AnyAsync(a => a.Id == assignmentId, ct))
            return ServiceResult<FileDto>.Fail(ErrorCodes.NotFound, "الواجب غير موجود");

        var err = FileRules.Validate(file.FileName, file.Length, MaxFileBytes, out var name, out var ext, out var contentType);
        if (err is not null) return ServiceResult<FileDto>.Fail(ErrorCodes.ValidationFailed, err);

        if (!FileRules.ContentMatchesExtension(file.Content, ext))
            return ServiceResult<FileDto>.Fail(ErrorCodes.ValidationFailed, FileRules.ContentMismatchMessage);

        if (await _db.Set<AssignmentAttachment>().CountAsync(x => x.AssignmentId == assignmentId, ct) >= MaxAttachments)
            return ServiceResult<FileDto>.Fail(ErrorCodes.ValidationFailed, $"الحد الأقصى {MaxAttachments} مرفقات لكل واجب");

        var stored = await _files.SaveAsync(file.Content, ext, ct);
        try
        {
            var att = new AssignmentAttachment
            {
                AssignmentId = assignmentId, FileName = name, StoredName = stored,
                ContentType = contentType, SizeBytes = file.Length
            };
            _db.Set<AssignmentAttachment>().Add(att);
            _db.AuditLogs.Add(Audit(actorId, "Assignment.UploadAttachment", assignmentId, name));
            await _db.SaveChangesAsync(ct);
            return ServiceResult<FileDto>.Ok(new FileDto(att.Id, att.FileName, att.ContentType, att.SizeBytes));
        }
        catch
        {
            await DeleteFilesAsync(new[] { stored });
            throw;
        }
    }

    public async Task<ServiceResult> DeleteAttachmentAsync(Guid attachmentId, Guid actorId, CancellationToken ct = default)
    {
        var att = await _db.Set<AssignmentAttachment>().FirstOrDefaultAsync(x => x.Id == attachmentId, ct);
        if (att is null) return ServiceResult.Fail(ErrorCodes.NotFound, "المرفق غير موجود");

        _db.Set<AssignmentAttachment>().Remove(att);
        _db.AuditLogs.Add(Audit(actorId, "Assignment.DeleteAttachment", att.AssignmentId, att.FileName));
        await _db.SaveChangesAsync(ct);
        await DeleteFilesAsync(new[] { att.StoredName });
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<FileContent>> OpenAttachmentAsync(Guid attachmentId, CancellationToken ct = default)
    {
        var att = await _db.Set<AssignmentAttachment>().AsNoTracking().FirstOrDefaultAsync(x => x.Id == attachmentId, ct);
        return Open(att?.FileName, att?.ContentType, att?.StoredName);
    }

    // ---------------- submissions ----------------
    public async Task<ServiceResult<SubmissionDetailDto>> GetSubmissionAsync(Guid assignmentId, Guid studentId, CancellationToken ct = default)
    {
        var dto = await LoadSubmissionAsync(assignmentId, studentId, ct);
        return dto is null
            ? ServiceResult<SubmissionDetailDto>.Fail(ErrorCodes.NotFound, "لا يوجد تسليم لهذا الطالب")
            : ServiceResult<SubmissionDetailDto>.Ok(dto);
    }

    public async Task<ServiceResult<SubmissionDetailDto>> GradeAsync(
        Guid assignmentId, Guid studentId, GradeSubmissionRequest req, Guid actorId, CancellationToken ct = default)
    {
        var sub = await _db.Set<Submission>().Include(s => s.Assignment)
            .FirstOrDefaultAsync(s => s.AssignmentId == assignmentId && s.StudentId == studentId, ct);
        if (sub is null) return ServiceResult<SubmissionDetailDto>.Fail(ErrorCodes.NotFound, "لا يوجد تسليم لهذا الطالب");

        if (req.Score < 0 || req.Score > sub.Assignment.MaxScore)
            return ServiceResult<SubmissionDetailDto>.Fail(ErrorCodes.ValidationFailed,
                $"الدرجة يجب أن تكون بين 0 و {sub.Assignment.MaxScore:0.##}");
        if (req.Feedback is { Length: > 4000 })
            return ServiceResult<SubmissionDetailDto>.Fail(ErrorCodes.ValidationFailed, "الملاحظات طويلة جداً");

        sub.Score = Math.Round(req.Score, 2);
        sub.Feedback = string.IsNullOrWhiteSpace(req.Feedback) ? null : req.Feedback.Trim();
        sub.GradedAt = _clock.GetUtcNow();
        sub.GradedByUserId = actorId;
        _db.AuditLogs.Add(Audit(actorId, "Assignment.Grade", assignmentId, $"student {studentId}: {sub.Score}"));
        await _db.SaveChangesAsync(ct);
        await _notify.NotifyStudentsAsync(new[] { studentId }, NotificationType.AssignmentGraded,
            "تم تصحيح واجب: " + sub.Assignment.Title, null, $"/student/assignments/{assignmentId}", true, ct);
        return ServiceResult<SubmissionDetailDto>.Ok((await LoadSubmissionAsync(assignmentId, studentId, ct))!);
    }

    public async Task<ServiceResult<FileContent>> OpenSubmissionFileAsync(Guid fileId, CancellationToken ct = default)
    {
        var f = await _db.Set<SubmissionFile>().AsNoTracking().FirstOrDefaultAsync(x => x.Id == fileId, ct);
        return Open(f?.FileName, f?.ContentType, f?.StoredName);
    }

    // ---------------- helpers ----------------
    private ServiceResult<FileContent> Open(string? fileName, string? contentType, string? storedName)
    {
        if (fileName is null || contentType is null || storedName is null)
            return ServiceResult<FileContent>.Fail(ErrorCodes.NotFound, "الملف غير موجود");
        try
        {
            return ServiceResult<FileContent>.Ok(new FileContent(fileName, contentType, _files.OpenRead(storedName)));
        }
        catch (FileNotFoundException)
        {
            return ServiceResult<FileContent>.Fail(ErrorCodes.NotFound, "الملف غير متوفر على الخادم");
        }
    }

    private static string? Validate(AssignmentRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Title)) return "أدخل عنوان الواجب";
        if (r.Title.Trim().Length > 200) return "العنوان طويل جداً";
        if (r.Description is { Length: > 4000 }) return "الوصف طويل جداً";
        if ((r.GroupId is null) == (r.CourseId is null)) return "اختر مجموعة أو كورساً (واحداً فقط)";
        if (r.MaxScore <= 0 || r.MaxScore > 10000) return "الدرجة العظمى يجب أن تكون بين 1 و 10000";
        return null;
    }

    private async Task<HashSet<Guid>> AudienceIdsAsync(Guid? groupId, Guid? courseId, CancellationToken ct)
    {
        List<Guid> ids = groupId is not null
            ? await _db.Set<GroupStudent>().AsNoTracking().Where(g => g.GroupId == groupId).Select(g => g.StudentId).ToListAsync(ct)
            : await _db.Set<Enrollment>().AsNoTracking().Where(e => e.CourseId == courseId).Select(e => e.StudentId).ToListAsync(ct);
        return ids.ToHashSet();
    }

    private async Task<AssignmentDetailDto?> LoadDetailAsync(Guid id, CancellationToken ct)
    {
        var a = await _db.Set<Assignment>().AsNoTracking()
            .Include(x => x.Group).Include(x => x.Course).Include(x => x.Attachments)
            .AsSplitQuery().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (a is null) return null;

        var subs = await _db.Set<Submission>().AsNoTracking().Where(s => s.AssignmentId == id).ToListAsync(ct);
        var audience = await AudienceIdsAsync(a.GroupId, a.CourseId, ct);
        audience.UnionWith(subs.Select(s => s.StudentId));

        var names = await _db.Students.AsNoTracking()
            .Where(s => audience.Contains(s.Id))
            .ToDictionaryAsync(s => s.Id, s => s.FullName, ct);

        var rows = audience
            .Select(sid =>
            {
                var s = subs.FirstOrDefault(x => x.StudentId == sid);
                return new SubmissionRowDto(sid, names.GetValueOrDefault(sid, "—"), SubmissionStatusHelper.Of(s),
                    s?.SubmittedAt, s?.IsLate ?? false, s?.Score);
            })
            .OrderBy(r => r.StudentName)
            .ToList();

        return new AssignmentDetailDto(
            a.Id, a.Title, a.Description, a.GroupId, a.Group?.Name, a.CourseId, a.Course?.Title,
            a.DueAt, a.MaxScore, a.IsPublished,
            a.Attachments.OrderBy(f => f.CreatedAt).Select(f => new FileDto(f.Id, f.FileName, f.ContentType, f.SizeBytes)).ToList(),
            rows);
    }

    private async Task<SubmissionDetailDto?> LoadSubmissionAsync(Guid assignmentId, Guid studentId, CancellationToken ct)
    {
        var s = await _db.Set<Submission>().AsNoTracking()
            .Include(x => x.Files).Include(x => x.Assignment).Include(x => x.Student)
            .AsSplitQuery()
            .FirstOrDefaultAsync(x => x.AssignmentId == assignmentId && x.StudentId == studentId, ct);
        if (s is null) return null;

        return new SubmissionDetailDto(
            assignmentId, studentId, s.Student.FullName, SubmissionStatusHelper.Of(s),
            s.TextAnswer, s.SubmittedAt, s.IsLate, s.Score, s.Feedback, s.GradedAt, s.Assignment.MaxScore,
            s.Files.OrderBy(f => f.CreatedAt).Select(f => new FileDto(f.Id, f.FileName, f.ContentType, f.SizeBytes)).ToList());
    }

    private async Task DeleteFilesAsync(IEnumerable<string> storedNames)
    {
        foreach (var name in storedNames)
        {
            try { await _files.DeleteAsync(name); }
            catch { /* best effort */ }
        }
    }

    private static AuditLog Audit(Guid actorId, string action, Guid entityId, string? details) => new()
    {
        ActorUserId = actorId, Action = action, EntityType = "Assignment", EntityId = entityId.ToString(), Details = details
    };
}

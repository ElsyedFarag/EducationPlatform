using EducationPlatform.Application.Assignments;
using EducationPlatform.Application.Common;
using EducationPlatform.Application.Storage;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Persistence;
using EducationPlatform.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Assignments;

public class StudentAssignmentService : IStudentAssignmentService
{
    private const long MaxFileBytes = 15L * 1024 * 1024;
    private const int MaxFiles = 5;
    private const int MaxTextLength = 10000;
    private const string NotFoundMessage = "الواجب غير موجود أو غير متاح لك";

    private readonly AppDbContext _db;
    private readonly IFileStorage _files;
    private readonly TimeProvider _clock;

    public StudentAssignmentService(AppDbContext db, IFileStorage files, TimeProvider clock)
    {
        _db = db; _files = files; _clock = clock;
    }

    public async Task<ServiceResult<IReadOnlyList<StudentAssignmentListItemDto>>> ListAsync(Guid userId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<IReadOnlyList<StudentAssignmentListItemDto>>.Fail(ErrorCodes.NotFound, "حساب الطالب غير موجود");

        var rows = await (await AccessibleAsync(sid.Value, ct))
            .Select(a => new
            {
                a.Id, a.Title, a.DueAt, a.MaxScore,
                Label = a.Group != null ? a.Group.Subject.Name : a.Course!.Title
            })
            .ToListAsync(ct);

        var ids = rows.Select(r => r.Id).ToList();
        var subs = await _db.Set<Submission>().AsNoTracking()
            .Where(s => s.StudentId == sid && ids.Contains(s.AssignmentId))
            .ToDictionaryAsync(s => s.AssignmentId, ct);

        IReadOnlyList<StudentAssignmentListItemDto> list = rows
            .OrderBy(r => r.DueAt)
            .Select(r =>
            {
                subs.TryGetValue(r.Id, out var s);
                var graded = s?.GradedAt is not null;
                return new StudentAssignmentListItemDto(
                    r.Id, r.Title, r.Label, r.DueAt, r.MaxScore,
                    SubmissionStatusHelper.Of(s), s?.SubmittedAt,
                    graded ? s!.Score : null); // score is hidden until graded
            })
            .ToList();
        return ServiceResult<IReadOnlyList<StudentAssignmentListItemDto>>.Ok(list);
    }

    public async Task<ServiceResult<StudentAssignmentDto>> GetAsync(Guid userId, Guid assignmentId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<StudentAssignmentDto>.Fail(ErrorCodes.NotFound, NotFoundMessage);

        var dto = await BuildAsync(sid.Value, assignmentId, ct);
        return dto is null
            ? ServiceResult<StudentAssignmentDto>.Fail(ErrorCodes.NotFound, NotFoundMessage)
            : ServiceResult<StudentAssignmentDto>.Ok(dto);
    }

    public async Task<ServiceResult<StudentAssignmentDto>> SubmitAsync(
        Guid userId, Guid assignmentId, string? textAnswer, IReadOnlyList<Guid> keepFileIds,
        IReadOnlyList<NewFile> newFiles, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null || !await (await AccessibleAsync(sid.Value, ct)).AnyAsync(a => a.Id == assignmentId, ct))
            return ServiceResult<StudentAssignmentDto>.Fail(ErrorCodes.NotFound, NotFoundMessage);

        var assignment = await _db.Set<Assignment>().AsNoTracking().FirstAsync(a => a.Id == assignmentId, ct);
        var now = _clock.GetUtcNow();

        var sub = await _db.Set<Submission>().Include(s => s.Files)
            .FirstOrDefaultAsync(s => s.AssignmentId == assignmentId && s.StudentId == sid, ct);

        if (sub is not null)
        {
            if (sub.GradedAt is not null)
                return Fail("تم تصحيح الواجب ولا يمكن تعديل التسليم");
            if (now > assignment.DueAt)
                return Fail("انتهى موعد التسليم ولا يمكن تعديل التسليم");
        }

        var text = string.IsNullOrWhiteSpace(textAnswer) ? null : textAnswer.Trim();
        if (text is { Length: > MaxTextLength }) return Fail("الإجابة النصية طويلة جداً");

        var existing = sub?.Files.ToList() ?? new List<SubmissionFile>();
        var keep = existing.Where(f => keepFileIds.Contains(f.Id)).ToList();
        var remove = existing.Except(keep).ToList();

        if (keep.Count + newFiles.Count > MaxFiles) return Fail($"الحد الأقصى {MaxFiles} ملفات لكل تسليم");
        if (text is null && keep.Count + newFiles.Count == 0) return Fail("اكتب إجابة أو أرفق ملفاً واحداً على الأقل");

        // Validate everything before touching storage.
        var prepared = new List<(NewFile File, string Name, string Ext, string ContentType)>();
        foreach (var f in newFiles)
        {
            var err = FileRules.Validate(f.FileName, f.Length, MaxFileBytes, out var name, out var ext, out var ct2);
            if (err is not null) return Fail(err);
            if (!FileRules.ContentMatchesExtension(f.Content, ext)) return Fail(FileRules.ContentMismatchMessage);
            prepared.Add((f, name, ext, ct2));
        }

        var savedNames = new List<string>();
        try
        {
            if (sub is null)
            {
                sub = new Submission { AssignmentId = assignmentId, StudentId = sid.Value };
                _db.Set<Submission>().Add(sub);
            }

            sub.TextAnswer = text;
            sub.SubmittedAt = now;
            sub.IsLate = now > assignment.DueAt;

            foreach (var r in remove) _db.Set<SubmissionFile>().Remove(r);

            foreach (var p in prepared)
            {
                var stored = await _files.SaveAsync(p.File.Content, p.Ext, ct);
                savedNames.Add(stored);
                _db.Set<SubmissionFile>().Add(new SubmissionFile
                {
                    SubmissionId = sub.Id, FileName = p.Name, StoredName = stored,
                    ContentType = p.ContentType, SizeBytes = p.File.Length
                });
            }

            _db.AuditLogs.Add(new AuditLog
            {
                ActorUserId = userId, Action = "Assignment.Submit", EntityType = "Assignment",
                EntityId = assignmentId.ToString(), Details = sub.IsLate ? "late" : null
            });
            await _db.SaveChangesAsync(ct);
        }
        catch
        {
            foreach (var n in savedNames) { try { await _files.DeleteAsync(n); } catch { } }
            throw;
        }

        foreach (var r in remove) { try { await _files.DeleteAsync(r.StoredName); } catch { } }

        return ServiceResult<StudentAssignmentDto>.Ok((await BuildAsync(sid.Value, assignmentId, ct))!);

        static ServiceResult<StudentAssignmentDto> Fail(string m) =>
            ServiceResult<StudentAssignmentDto>.Fail(ErrorCodes.ValidationFailed, m);
    }

    public async Task<ServiceResult<FileContent>> OpenAttachmentAsync(Guid userId, Guid attachmentId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<FileContent>.Fail(ErrorCodes.NotFound, "الملف غير موجود");

        var att = await _db.Set<AssignmentAttachment>().AsNoTracking().FirstOrDefaultAsync(a => a.Id == attachmentId, ct);
        if (att is null || !await (await AccessibleAsync(sid.Value, ct)).AnyAsync(a => a.Id == att.AssignmentId, ct))
            return ServiceResult<FileContent>.Fail(ErrorCodes.NotFound, "الملف غير موجود");

        return Open(att.FileName, att.ContentType, att.StoredName);
    }

    public async Task<ServiceResult<FileContent>> OpenSubmissionFileAsync(Guid userId, Guid fileId, CancellationToken ct = default)
    {
        var sid = await StudentIdAsync(userId, ct);
        if (sid is null) return ServiceResult<FileContent>.Fail(ErrorCodes.NotFound, "الملف غير موجود");

        // Own files only.
        var f = await _db.Set<SubmissionFile>().AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == fileId && x.Submission.StudentId == sid, ct);
        if (f is null) return ServiceResult<FileContent>.Fail(ErrorCodes.NotFound, "الملف غير موجود");

        return Open(f.FileName, f.ContentType, f.StoredName);
    }

    // ---------------- helpers ----------------
    private ServiceResult<FileContent> Open(string fileName, string contentType, string storedName)
    {
        try { return ServiceResult<FileContent>.Ok(new FileContent(fileName, contentType, _files.OpenRead(storedName))); }
        catch (FileNotFoundException) { return ServiceResult<FileContent>.Fail(ErrorCodes.NotFound, "الملف غير متوفر على الخادم"); }
    }

    private Task<Guid?> StudentIdAsync(Guid userId, CancellationToken ct) =>
        _db.Students.AsNoTracking().Where(s => s.UserId == userId).Select(s => (Guid?)s.Id).FirstOrDefaultAsync(ct);

    /// Published assignments for the student's groups, or for published courses the student is enrolled in.
    /// Membership is loaded first and applied with Contains, which keeps the SQL simple and predictable.
    private async Task<IQueryable<Assignment>> AccessibleAsync(Guid studentId, CancellationToken ct)
    {
        var groupIds = await _db.Set<GroupStudent>().AsNoTracking()
            .Where(g => g.StudentId == studentId).Select(g => g.GroupId).ToListAsync(ct);
        var courseIds = await _db.Set<Enrollment>().AsNoTracking()
            .Where(e => e.StudentId == studentId && e.Course.IsPublished).Select(e => e.CourseId).ToListAsync(ct);

        return _db.Set<Assignment>().AsNoTracking().Where(a => a.IsPublished && (
            (a.GroupId != null && groupIds.Contains(a.GroupId.Value)) ||
            (a.CourseId != null && courseIds.Contains(a.CourseId.Value))));
    }

    private async Task<StudentAssignmentDto?> BuildAsync(Guid studentId, Guid assignmentId, CancellationToken ct)
    {
        var a = await (await AccessibleAsync(studentId, ct)).Where(x => x.Id == assignmentId)
            .Select(x => new
            {
                x.Id, x.Title, x.Description, x.DueAt, x.MaxScore,
                Label = x.Group != null ? x.Group.Subject.Name : x.Course!.Title,
                Attachments = x.Attachments.OrderBy(f => f.CreatedAt)
                    .Select(f => new FileDto(f.Id, f.FileName, f.ContentType, f.SizeBytes)).ToList()
            })
            .FirstOrDefaultAsync(ct);
        if (a is null) return null;

        var s = await _db.Set<Submission>().AsNoTracking().Include(x => x.Files)
            .FirstOrDefaultAsync(x => x.AssignmentId == assignmentId && x.StudentId == studentId, ct);

        var now = _clock.GetUtcNow();
        var graded = s?.GradedAt is not null;
        var open = now <= a.DueAt;

        // First submission is allowed any time (flagged late); edits only before the deadline and before grading.
        var canSubmit = s is null;
        var canEdit = s is not null && !graded && open;

        StudentSubmissionDto? sub = s is null ? null : new StudentSubmissionDto(
            s.TextAnswer, s.SubmittedAt, s.IsLate,
            graded ? s.Score : null, graded ? s.Feedback : null, s.GradedAt,
            s.Files.OrderBy(f => f.CreatedAt).Select(f => new FileDto(f.Id, f.FileName, f.ContentType, f.SizeBytes)).ToList());

        return new StudentAssignmentDto(
            a.Id, a.Title, a.Description, a.Label, a.DueAt, a.MaxScore,
            SubmissionStatusHelper.Of(s), canSubmit, canEdit, a.Attachments, sub);
    }
}

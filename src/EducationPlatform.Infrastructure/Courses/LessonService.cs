using EducationPlatform.Infrastructure.Storage;
using EducationPlatform.Application.Common;
using EducationPlatform.Application.Courses;
using EducationPlatform.Application.Storage;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Courses;

public class LessonService : ILessonService
{
    private const long MaxFileBytes = 25L * 1024 * 1024;
    private const int MaxAttachmentsPerLesson = 20;

    // Allow-list only: no html / svg / js / exe, so an uploaded file can never run in the browser.
    private static readonly Dictionary<string, string> AllowedTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".pdf"] = "application/pdf",
        [".doc"] = "application/msword",
        [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        [".ppt"] = "application/vnd.ms-powerpoint",
        [".pptx"] = "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        [".xls"] = "application/vnd.ms-excel",
        [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".txt"] = "text/plain"
    };

    private readonly AppDbContext _db;
    private readonly IFileStorage _files;

    public LessonService(AppDbContext db, IFileStorage files)
    {
        _db = db; _files = files;
    }

    // ---------------- lessons ----------------
    public async Task<LessonDto?> GetAsync(Guid id, CancellationToken ct = default)
    {
        var l = await _db.Set<Lesson>().AsNoTracking()
            .Include(x => x.Module).Include(x => x.Attachments)
            .FirstOrDefaultAsync(x => x.Id == id, ct);
        return l is null ? null : ToDto(l);
    }

    public async Task<ServiceResult<LessonDto>> CreateAsync(Guid moduleId, LessonRequest req, Guid actorId, CancellationToken ct = default)
    {
        if (!await _db.Set<CourseModule>().AnyAsync(m => m.Id == moduleId, ct))
            return ServiceResult<LessonDto>.Fail(ErrorCodes.NotFound, "الوحدة غير موجودة");

        var lesson = new Lesson { ModuleId = moduleId };
        var bad = Apply(lesson, req);
        if (bad is not null) return ServiceResult<LessonDto>.Fail(bad.ErrorCode!, bad.Message);

        lesson.SortOrder = (await _db.Set<Lesson>().Where(l => l.ModuleId == moduleId).MaxAsync(l => (int?)l.SortOrder, ct) ?? 0) + 1;
        _db.Set<Lesson>().Add(lesson);
        _db.AuditLogs.Add(Audit(actorId, "Lesson.Create", lesson.Id, lesson.Title));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<LessonDto>.Ok((await GetAsync(lesson.Id, ct))!);
    }

    public async Task<ServiceResult<LessonDto>> UpdateAsync(Guid id, LessonRequest req, Guid actorId, CancellationToken ct = default)
    {
        var lesson = await _db.Set<Lesson>().FirstOrDefaultAsync(l => l.Id == id, ct);
        if (lesson is null) return ServiceResult<LessonDto>.Fail(ErrorCodes.NotFound, "الدرس غير موجود");

        var bad = Apply(lesson, req);
        if (bad is not null) return ServiceResult<LessonDto>.Fail(bad.ErrorCode!, bad.Message);

        _db.AuditLogs.Add(Audit(actorId, "Lesson.Update", id, lesson.Title));
        await _db.SaveChangesAsync(ct);
        return ServiceResult<LessonDto>.Ok((await GetAsync(id, ct))!);
    }

    public async Task<ServiceResult> SetPublishedAsync(Guid id, bool isPublished, Guid actorId, CancellationToken ct = default)
    {
        var lesson = await _db.Set<Lesson>().FirstOrDefaultAsync(l => l.Id == id, ct);
        if (lesson is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الدرس غير موجود");

        lesson.IsPublished = isPublished;
        _db.AuditLogs.Add(Audit(actorId, isPublished ? "Lesson.Publish" : "Lesson.Unpublish", id, lesson.Title));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> DeleteAsync(Guid id, Guid actorId, CancellationToken ct = default)
    {
        var lesson = await _db.Set<Lesson>().Include(l => l.Attachments).FirstOrDefaultAsync(l => l.Id == id, ct);
        if (lesson is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الدرس غير موجود");

        var stored = lesson.Attachments.Select(a => a.StoredName).ToList();
        _db.Set<Lesson>().Remove(lesson);
        _db.AuditLogs.Add(Audit(actorId, "Lesson.Delete", id, lesson.Title));
        await _db.SaveChangesAsync(ct);
        await DeleteFilesAsync(stored, ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> ReorderAsync(Guid moduleId, IReadOnlyList<Guid> orderedIds, Guid actorId, CancellationToken ct = default)
    {
        if (!await _db.Set<CourseModule>().AnyAsync(m => m.Id == moduleId, ct))
            return ServiceResult.Fail(ErrorCodes.NotFound, "الوحدة غير موجودة");

        var lessons = await _db.Set<Lesson>().Where(l => l.ModuleId == moduleId).ToListAsync(ct);
        if (!OrderingHelper.Apply(lessons, orderedIds, l => l.Id, (l, i) => l.SortOrder = i))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "قائمة الترتيب غير مطابقة لدروس الوحدة");

        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    // ---------------- attachments ----------------
    public async Task<ServiceResult<AttachmentDto>> UploadAttachmentAsync(
        Guid lessonId, Stream content, string fileName, long length, bool allowDownload, Guid actorId, CancellationToken ct = default)
    {
        if (!await _db.Set<Lesson>().AnyAsync(l => l.Id == lessonId, ct))
            return ServiceResult<AttachmentDto>.Fail(ErrorCodes.NotFound, "الدرس غير موجود");

        if (length <= 0) return ServiceResult<AttachmentDto>.Fail(ErrorCodes.ValidationFailed, "الملف فارغ");
        if (length > MaxFileBytes) return ServiceResult<AttachmentDto>.Fail(ErrorCodes.ValidationFailed, "حجم الملف يتجاوز 25 ميجابايت");

        var cleanName = SanitizeFileName(fileName);
        var ext = Path.GetExtension(cleanName);
        if (!AllowedTypes.TryGetValue(ext, out var contentType))
            return ServiceResult<AttachmentDto>.Fail(ErrorCodes.ValidationFailed,
                "نوع الملف غير مسموح. المسموح: PDF و Word و PowerPoint و Excel وصور PNG/JPG ونص TXT");

        if (!FileRules.ContentMatchesExtension(content, ext))
            return ServiceResult<AttachmentDto>.Fail(ErrorCodes.ValidationFailed, FileRules.ContentMismatchMessage);

        if (await _db.Set<LessonAttachment>().CountAsync(a => a.LessonId == lessonId, ct) >= MaxAttachmentsPerLesson)
            return ServiceResult<AttachmentDto>.Fail(ErrorCodes.ValidationFailed, $"الحد الأقصى {MaxAttachmentsPerLesson} مرفقاً لكل درس");

        var stored = await _files.SaveAsync(content, ext, ct);
        try
        {
            var att = new LessonAttachment
            {
                LessonId = lessonId, FileName = cleanName, StoredName = stored,
                ContentType = contentType, SizeBytes = length, AllowDownload = allowDownload
            };
            _db.Set<LessonAttachment>().Add(att);
            _db.AuditLogs.Add(Audit(actorId, "Lesson.UploadAttachment", lessonId, cleanName));
            await _db.SaveChangesAsync(ct);
            return ServiceResult<AttachmentDto>.Ok(ToDto(att));
        }
        catch
        {
            await DeleteFilesAsync(new[] { stored }, CancellationToken.None); // don't leave an orphan behind
            throw;
        }
    }

    public async Task<ServiceResult> SetAttachmentDownloadAsync(Guid attachmentId, bool allowDownload, Guid actorId, CancellationToken ct = default)
    {
        var att = await _db.Set<LessonAttachment>().FirstOrDefaultAsync(a => a.Id == attachmentId, ct);
        if (att is null) return ServiceResult.Fail(ErrorCodes.NotFound, "المرفق غير موجود");

        att.AllowDownload = allowDownload;
        _db.AuditLogs.Add(Audit(actorId, "Lesson.SetAttachmentDownload", att.LessonId, $"{att.FileName}: {allowDownload}"));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> DeleteAttachmentAsync(Guid attachmentId, Guid actorId, CancellationToken ct = default)
    {
        var att = await _db.Set<LessonAttachment>().FirstOrDefaultAsync(a => a.Id == attachmentId, ct);
        if (att is null) return ServiceResult.Fail(ErrorCodes.NotFound, "المرفق غير موجود");

        _db.Set<LessonAttachment>().Remove(att);
        _db.AuditLogs.Add(Audit(actorId, "Lesson.DeleteAttachment", att.LessonId, att.FileName));
        await _db.SaveChangesAsync(ct);
        await DeleteFilesAsync(new[] { att.StoredName }, ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<AttachmentFile>> OpenAttachmentAsync(Guid attachmentId, CancellationToken ct = default)
    {
        var att = await _db.Set<LessonAttachment>().AsNoTracking().FirstOrDefaultAsync(a => a.Id == attachmentId, ct);
        if (att is null) return ServiceResult<AttachmentFile>.Fail(ErrorCodes.NotFound, "المرفق غير موجود");

        try
        {
            return ServiceResult<AttachmentFile>.Ok(new AttachmentFile(att.FileName, att.ContentType, _files.OpenRead(att.StoredName)));
        }
        catch (FileNotFoundException)
        {
            return ServiceResult<AttachmentFile>.Fail(ErrorCodes.NotFound, "الملف غير متوفر على الخادم");
        }
    }

    // ---------------- helpers ----------------
    private static ServiceResult? Apply(Lesson l, LessonRequest r)
    {
        string? video = null, external = null, text = null;
        int? duration = null;

        switch (r.Type)
        {
            case LessonType.Video:
                if (!IsHttpUrl(r.VideoUrl)) return Invalid("أدخل رابط فيديو صحيحاً يبدأ بـ http:// أو https://");
                video = r.VideoUrl!.Trim();
                duration = r.VideoDurationMinutes;
                break;

            case LessonType.ExternalLink:
                if (!IsHttpUrl(r.ExternalUrl)) return Invalid("أدخل رابطاً صحيحاً يبدأ بـ http:// أو https://");
                external = r.ExternalUrl!.Trim();
                break;

            case LessonType.Text:
                if (string.IsNullOrWhiteSpace(r.TextContent)) return Invalid("أدخل نص الدرس");
                text = r.TextContent.Trim();
                break;

            case LessonType.Mixed:
                if (!string.IsNullOrWhiteSpace(r.VideoUrl))
                {
                    if (!IsHttpUrl(r.VideoUrl)) return Invalid("رابط الفيديو غير صحيح");
                    video = r.VideoUrl.Trim();
                    duration = r.VideoDurationMinutes;
                }
                if (!string.IsNullOrWhiteSpace(r.ExternalUrl))
                {
                    if (!IsHttpUrl(r.ExternalUrl)) return Invalid("الرابط الخارجي غير صحيح");
                    external = r.ExternalUrl.Trim();
                }
                text = string.IsNullOrWhiteSpace(r.TextContent) ? null : r.TextContent.Trim();
                break;

            // Pdf / File lessons carry their content as attachments only.
        }

        l.Title = r.Title.Trim();
        l.Type = r.Type;
        l.VideoUrl = video;
        l.VideoDurationMinutes = duration;
        l.ExternalUrl = external;
        l.TextContent = text;
        l.IsPublished = r.IsPublished;
        return null;
    }

    // Only http/https: blocks javascript:, data:, file: and similar schemes.
    private static bool IsHttpUrl(string? s) =>
        !string.IsNullOrWhiteSpace(s) && s.Length <= 1000 &&
        Uri.TryCreate(s.Trim(), UriKind.Absolute, out var u) &&
        (u.Scheme == Uri.UriSchemeHttp || u.Scheme == Uri.UriSchemeHttps);

    private static ServiceResult Invalid(string message) => ServiceResult.Fail(ErrorCodes.ValidationFailed, message);

    private static string SanitizeFileName(string name)
    {
        var n = Path.GetFileName(name ?? "").Trim();
        n = new string(n.Where(c => !char.IsControl(c)).ToArray());
        if (n.Length > 255) n = n[^255..];
        return n.Length == 0 ? "file" : n;
    }

    private static LessonDto ToDto(Lesson l) => new(
        l.Id, l.ModuleId, l.Module.CourseId, l.Title, l.Type, l.VideoUrl, l.VideoDurationMinutes,
        l.ExternalUrl, l.TextContent, l.IsPublished, l.SortOrder,
        l.Attachments.OrderBy(a => a.CreatedAt).Select(ToDto).ToList());

    private static AttachmentDto ToDto(LessonAttachment a) =>
        new(a.Id, a.FileName, a.ContentType, a.SizeBytes, a.AllowDownload, a.CreatedAt);

    private async Task DeleteFilesAsync(IEnumerable<string> storedNames, CancellationToken ct)
    {
        foreach (var name in storedNames)
        {
            try { await _files.DeleteAsync(name, ct); }
            catch { /* best effort */ }
        }
    }

    private static AuditLog Audit(Guid actorId, string action, Guid entityId, string? details) => new()
    {
        ActorUserId = actorId, Action = action, EntityType = "Lesson", EntityId = entityId.ToString(), Details = details
    };
}

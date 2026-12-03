using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Courses;

public interface ILessonService
{
    Task<LessonDto?> GetAsync(Guid id, CancellationToken ct = default);
    Task<ServiceResult<LessonDto>> CreateAsync(Guid moduleId, LessonRequest request, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<LessonDto>> UpdateAsync(Guid id, LessonRequest request, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> SetPublishedAsync(Guid id, bool isPublished, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> DeleteAsync(Guid id, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> ReorderAsync(Guid moduleId, IReadOnlyList<Guid> orderedIds, Guid actorId, CancellationToken ct = default);

    Task<ServiceResult<AttachmentDto>> UploadAttachmentAsync(Guid lessonId, Stream content, string fileName, long length, bool allowDownload, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> SetAttachmentDownloadAsync(Guid attachmentId, bool allowDownload, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> DeleteAttachmentAsync(Guid attachmentId, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<AttachmentFile>> OpenAttachmentAsync(Guid attachmentId, CancellationToken ct = default);
}

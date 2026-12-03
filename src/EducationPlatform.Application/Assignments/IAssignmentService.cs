using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Assignments;

public interface IAssignmentService
{
    Task<IReadOnlyList<AssignmentListItemDto>> ListAsync(Guid? groupId, Guid? courseId, CancellationToken ct = default);
    Task<(IReadOnlyList<AssignmentListItemDto> Items, int Total)> PageAsync(Guid? groupId, Guid? courseId, int page, int pageSize, CancellationToken ct = default);
    Task<ServiceResult<AssignmentDetailDto>> GetAsync(Guid id, CancellationToken ct = default);
    Task<ServiceResult<AssignmentDetailDto>> CreateAsync(AssignmentRequest req, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<AssignmentDetailDto>> UpdateAsync(Guid id, AssignmentRequest req, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> SetPublishedAsync(Guid id, bool isPublished, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> DeleteAsync(Guid id, Guid actorId, CancellationToken ct = default);

    Task<ServiceResult<FileDto>> UploadAttachmentAsync(Guid assignmentId, NewFile file, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> DeleteAttachmentAsync(Guid attachmentId, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<FileContent>> OpenAttachmentAsync(Guid attachmentId, CancellationToken ct = default);

    Task<ServiceResult<SubmissionDetailDto>> GetSubmissionAsync(Guid assignmentId, Guid studentId, CancellationToken ct = default);
    Task<ServiceResult<SubmissionDetailDto>> GradeAsync(Guid assignmentId, Guid studentId, GradeSubmissionRequest req, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<FileContent>> OpenSubmissionFileAsync(Guid fileId, CancellationToken ct = default);
}

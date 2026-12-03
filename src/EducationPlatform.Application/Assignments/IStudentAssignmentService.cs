using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Assignments;

/// Everything is keyed by the student's user id taken from the token, never from the request.
public interface IStudentAssignmentService
{
    Task<ServiceResult<IReadOnlyList<StudentAssignmentListItemDto>>> ListAsync(Guid userId, CancellationToken ct = default);
    Task<ServiceResult<StudentAssignmentDto>> GetAsync(Guid userId, Guid assignmentId, CancellationToken ct = default);

    Task<ServiceResult<StudentAssignmentDto>> SubmitAsync(
        Guid userId, Guid assignmentId, string? textAnswer, IReadOnlyList<Guid> keepFileIds,
        IReadOnlyList<NewFile> newFiles, CancellationToken ct = default);

    Task<ServiceResult<FileContent>> OpenAttachmentAsync(Guid userId, Guid attachmentId, CancellationToken ct = default);
    Task<ServiceResult<FileContent>> OpenSubmissionFileAsync(Guid userId, Guid fileId, CancellationToken ct = default);
}

using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

public class SubmissionFile : BaseEntity
{
    public Guid SubmissionId { get; set; }
    public Submission Submission { get; set; } = default!;

    public string FileName { get; set; } = default!;
    public string StoredName { get; set; } = default!;
    public string ContentType { get; set; } = default!;
    public long SizeBytes { get; set; }
}

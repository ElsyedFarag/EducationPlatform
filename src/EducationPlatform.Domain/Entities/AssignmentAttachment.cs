using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

public class AssignmentAttachment : BaseEntity
{
    public Guid AssignmentId { get; set; }
    public Assignment Assignment { get; set; } = default!;

    public string FileName { get; set; } = default!;
    public string StoredName { get; set; } = default!;
    public string ContentType { get; set; } = default!;
    public long SizeBytes { get; set; }
}

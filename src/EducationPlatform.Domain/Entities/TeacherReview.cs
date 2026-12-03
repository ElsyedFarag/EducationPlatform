using EducationPlatform.Domain.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Domain.Entities;

/// A student's or parent's rating of the teacher. One per account; editing it sends it back to review.
/// It appears on the public site only when Approved AND the author allowed publishing.
public class TeacherReview : BaseEntity
{
    public Guid UserId { get; set; }
    public string AuthorRole { get; set; } = default!;   // "Student" | "Parent"
    public string DisplayName { get; set; } = default!;  // short name, e.g. "محمد ف."
    public int Rating { get; set; }                       // 1..5
    public string? Comment { get; set; }
    public bool AllowPublish { get; set; }
    public ReviewStatus Status { get; set; } = ReviewStatus.Pending;
    public string? TeacherReply { get; set; }
    public DateTimeOffset? RepliedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

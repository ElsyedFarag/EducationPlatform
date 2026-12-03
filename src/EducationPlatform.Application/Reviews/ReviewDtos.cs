using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Reviews;

public class MyReviewRequest
{
    public int Rating { get; set; }
    public string? Comment { get; set; }
    public bool AllowPublish { get; set; }
}

public record MyReviewDto(int Rating, string? Comment, bool AllowPublish, ReviewStatus Status, string? TeacherReply, DateTimeOffset UpdatedAt);

/// What the teacher sees: the author's short name, never a full name or e-mail.
public record ReviewAdminDto(Guid Id, string DisplayName, string AuthorRole, int Rating, string? Comment, bool AllowPublish,
    ReviewStatus Status, string? TeacherReply, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt);

public class ReviewStatusRequest { public ReviewStatus Status { get; set; } }
public class ReviewReplyRequest { public string? Reply { get; set; } }

/// distribution[0] = number of 1-star reviews ... distribution[4] = 5-star.
public record ReviewSummaryDto(double Average, int Count, IReadOnlyList<int> Distribution);

public record ReviewAdminSummaryDto(ReviewSummaryDto All, int Pending, double? Last30Average, int Last30Count, double? Previous30Average);

public record PublicReviewDto(Guid Id, string DisplayName, string AuthorRole, int Rating, string? Comment, string? TeacherReply, DateOnly Date);

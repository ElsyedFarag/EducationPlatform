using EducationPlatform.Domain.Enums;
using Microsoft.AspNetCore.Identity;

namespace EducationPlatform.Infrastructure.Identity;

public class ApplicationUser : IdentityUser<Guid>
{
    public AccountStatus Status { get; set; } = AccountStatus.Pending;
    public string? RejectionReason { get; set; }
    /// Used by accounts that have no profile table of their own (the teacher). Students and parents keep their name in their own table.
    public string? FullName { get; set; }
    /// Personal profile picture (private file storage). Served only to its owner through /api/profile/photo.
    public string? ProfilePhotoStoredName { get; set; }
    public string? ProfilePhotoContentType { get; set; }
    public DateTimeOffset? ProfilePhotoUpdatedAt { get; set; }
    public DateTimeOffset StatusChangedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

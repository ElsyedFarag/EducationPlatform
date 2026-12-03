using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

public class RefreshToken : BaseEntity
{
    public Guid UserId { get; set; }
    public string TokenHash { get; set; } = default!; // SHA-256 of the raw token; raw token is never stored
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
    /// Set only when the token was replaced by a normal refresh (not by logout / password change).
    public DateTimeOffset? RotatedAt { get; set; }
}

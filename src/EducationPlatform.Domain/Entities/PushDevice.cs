using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

/// One browser or phone that agreed to receive push notifications for a user.
public class PushDevice : BaseEntity
{
    public Guid UserId { get; set; }
    public string Endpoint { get; set; } = default!;
    public string P256dh { get; set; } = default!;
    public string Auth { get; set; } = default!;
    public string? UserAgent { get; set; }
}

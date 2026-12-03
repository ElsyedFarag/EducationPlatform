namespace EducationPlatform.Domain.Common;

public abstract class BaseEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    // Always stored in UTC; convert to Asia/Riyadh only for display.
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

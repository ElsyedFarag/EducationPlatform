namespace EducationPlatform.Domain.Entities;

public class ParentStudent
{
    public Guid ParentId { get; set; }
    public Parent Parent { get; set; } = default!;

    public Guid StudentId { get; set; }
    public Student Student { get; set; } = default!;

    public DateTimeOffset LinkedAt { get; set; } = DateTimeOffset.UtcNow;
}

namespace EducationPlatform.Domain.Entities;

public class GroupStudent
{
    public Guid GroupId { get; set; }
    public Group Group { get; set; } = default!;

    public Guid StudentId { get; set; }
    public Student Student { get; set; } = default!;

    public DateTimeOffset JoinedAt { get; set; } = DateTimeOffset.UtcNow;
}

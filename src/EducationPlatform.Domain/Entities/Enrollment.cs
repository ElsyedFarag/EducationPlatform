namespace EducationPlatform.Domain.Entities;

public class Enrollment
{
    public Guid CourseId { get; set; }
    public Course Course { get; set; } = default!;

    public Guid StudentId { get; set; }
    public Student Student { get; set; } = default!;

    public DateTimeOffset EnrolledAt { get; set; } = DateTimeOffset.UtcNow;
}

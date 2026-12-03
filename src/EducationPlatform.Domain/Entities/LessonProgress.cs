namespace EducationPlatform.Domain.Entities;

/// A row exists = the student marked this lesson as completed.
public class LessonProgress
{
    public Guid StudentId { get; set; }
    public Student Student { get; set; } = default!;

    public Guid LessonId { get; set; }
    public Lesson Lesson { get; set; } = default!;

    public DateTimeOffset CompletedAt { get; set; } = DateTimeOffset.UtcNow;
}

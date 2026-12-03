namespace EducationPlatform.Domain.Entities;

/// The students invited to a class (a snapshot of the group at creation time, editable by the teacher).
public class LiveClassStudent
{
    public Guid LiveClassId { get; set; }
    public LiveClass LiveClass { get; set; } = default!;

    public Guid StudentId { get; set; }
    public Student Student { get; set; } = default!;

    public DateTimeOffset AddedAt { get; set; } = DateTimeOffset.UtcNow;
}

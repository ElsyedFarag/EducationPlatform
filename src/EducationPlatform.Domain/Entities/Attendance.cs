using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Domain.Entities;

public class Attendance
{
    public Guid LiveClassId { get; set; }
    public LiveClass LiveClass { get; set; } = default!;

    public Guid StudentId { get; set; }
    public Student Student { get; set; } = default!;

    public AttendanceStatus Status { get; set; }
    public string? Note { get; set; }                 // private teacher note, never shown to the student

    public DateTimeOffset MarkedAt { get; set; } = DateTimeOffset.UtcNow;
    public Guid MarkedByUserId { get; set; }
}

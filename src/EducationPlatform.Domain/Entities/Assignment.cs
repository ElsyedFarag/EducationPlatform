using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

/// Targets exactly one of: a group, or a course (enforced by a check constraint).
public class Assignment : BaseEntity
{
    public string Title { get; set; } = default!;
    public string? Description { get; set; }

    public Guid? GroupId { get; set; }
    public Group? Group { get; set; }

    public Guid? CourseId { get; set; }
    public Course? Course { get; set; }

    public DateTimeOffset DueAt { get; set; }   // UTC
    public decimal MaxScore { get; set; } = 100;
    public bool IsPublished { get; set; }

    public ICollection<AssignmentAttachment> Attachments { get; set; } = new List<AssignmentAttachment>();
    public ICollection<Submission> Submissions { get; set; } = new List<Submission>();
}

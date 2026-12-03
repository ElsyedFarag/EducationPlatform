using EducationPlatform.Domain.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Domain.Entities;

public class Lesson : BaseEntity
{
    public Guid ModuleId { get; set; }
    public CourseModule Module { get; set; } = default!;

    public string Title { get; set; } = default!;
    public LessonType Type { get; set; }

    public string? VideoUrl { get; set; }
    public int? VideoDurationMinutes { get; set; }
    public string? ExternalUrl { get; set; }
    public string? TextContent { get; set; }   // plain text only - never rendered as HTML

    public int SortOrder { get; set; }
    public bool IsPublished { get; set; }

    public ICollection<LessonAttachment> Attachments { get; set; } = new List<LessonAttachment>();
}

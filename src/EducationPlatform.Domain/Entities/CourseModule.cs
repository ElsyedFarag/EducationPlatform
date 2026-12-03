using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

public class CourseModule : BaseEntity
{
    public Guid CourseId { get; set; }
    public Course Course { get; set; } = default!;

    public string Title { get; set; } = default!;
    public string? Description { get; set; }
    public int SortOrder { get; set; }

    public ICollection<Lesson> Lessons { get; set; } = new List<Lesson>();
}

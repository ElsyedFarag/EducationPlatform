using EducationPlatform.Domain.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Domain.Entities;

public class Course : BaseEntity
{
    public string Title { get; set; } = default!;
    public string? Description { get; set; }

    public Guid GradeId { get; set; }
    public Grade Grade { get; set; } = default!;

    public Guid SubjectId { get; set; }
    public Subject Subject { get; set; } = default!;

    public DateOnly? StartDate { get; set; }
    public DateOnly? EndDate { get; set; }
    public bool IsPublished { get; set; }
    public CourseAccess Access { get; set; } = CourseAccess.Enrolled;

    public ICollection<CourseModule> Modules { get; set; } = new List<CourseModule>();
    public ICollection<Enrollment> Enrollments { get; set; } = new List<Enrollment>();
}

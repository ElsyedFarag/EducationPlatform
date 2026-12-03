using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

public class Subject : BaseEntity
{
    public string Name { get; set; } = default!;
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<GradeSubject> Grades { get; set; } = new List<GradeSubject>();
}

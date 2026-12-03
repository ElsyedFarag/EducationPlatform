using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

public class Grade : BaseEntity
{
    public string Name { get; set; } = default!;
    public string? Stage { get; set; }                 // المرحلة: ابتدائي / متوسط / ثانوي ...
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<GradeSubject> Subjects { get; set; } = new List<GradeSubject>();
}

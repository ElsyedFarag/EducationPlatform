using EducationPlatform.Domain.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Domain.Entities;

/// A recognition the teacher gives a student. It reaches the public home page only when it is published
/// AND the student's showcase consent is on.
public class HonorAward : BaseEntity
{
    public Guid StudentId { get; set; }
    public Student Student { get; set; } = default!;

    public HonorCategory Category { get; set; }
    public string Title { get; set; } = default!;       // the reason, e.g. "الأول في اختبار الوحدة الثالثة"
    public DateOnly AwardedOn { get; set; }
    public bool IsPublished { get; set; }
    public bool ShowPhoto { get; set; }
}

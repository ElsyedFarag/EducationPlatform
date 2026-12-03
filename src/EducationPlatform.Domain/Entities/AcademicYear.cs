using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

public class AcademicYear : BaseEntity
{
    public string Name { get; set; } = default!;      // e.g. 2026-2027
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public bool IsCurrent { get; set; }                // at most one current year (enforced in the service)
}

using EducationPlatform.Domain.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Domain.Entities;

public class Group : BaseEntity
{
    public string Name { get; set; } = default!;
    public string? Description { get; set; }

    public Guid GradeId { get; set; }
    public Grade Grade { get; set; } = default!;

    public Guid SubjectId { get; set; }
    public Subject Subject { get; set; } = default!;

    public TeachingMode Mode { get; set; }
    public int MaxStudents { get; set; }
    public decimal Price { get; set; }
    public GroupStatus Status { get; set; } = GroupStatus.Active;

    public ICollection<GroupStudent> Students { get; set; } = new List<GroupStudent>();
    public ICollection<GroupSlot> Slots { get; set; } = new List<GroupSlot>();
}

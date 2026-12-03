using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

public class Parent : BaseEntity
{
    public Guid UserId { get; set; }
    public string FullName { get; set; } = default!;
    public string? PhoneNumber { get; set; }

    public ICollection<ParentStudent> Students { get; set; } = new List<ParentStudent>();
}

using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

/// A weekly recurring time slot of a group. Times are Saudi local clock time (no timezone conversion).
public class GroupSlot : BaseEntity
{
    public Guid GroupId { get; set; }
    public Group Group { get; set; } = default!;

    public DayOfWeek Day { get; set; }
    public TimeOnly StartTime { get; set; }
    public int DurationMinutes { get; set; }
}

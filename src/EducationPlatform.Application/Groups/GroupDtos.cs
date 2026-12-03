using System.ComponentModel.DataAnnotations;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Groups;

public record GroupSlotDto(DayOfWeek Day, TimeOnly StartTime, int DurationMinutes);

public record GroupListItemDto(
    Guid Id, string Name, Guid GradeId, string GradeName, Guid SubjectId, string SubjectName,
    TeachingMode Mode, int MaxStudents, decimal Price, GroupStatus Status,
    int StudentsCount, IReadOnlyList<GroupSlotDto> Slots);

public record GroupStudentDto(Guid Id, string FullName, string Email, AccountStatus Status, DateTimeOffset JoinedAt);

public record GroupDetailDto(
    Guid Id, string Name, Guid GradeId, string GradeName, Guid SubjectId, string SubjectName,
    TeachingMode Mode, int MaxStudents, decimal Price, GroupStatus Status,
    int StudentsCount, IReadOnlyList<GroupSlotDto> Slots,
    string? Description, DateTimeOffset CreatedAt, IReadOnlyList<GroupStudentDto> Students);

public class GroupSlotRequest
{
    public DayOfWeek Day { get; set; }
    public TimeOnly StartTime { get; set; }
    [Range(15, 480)] public int DurationMinutes { get; set; } = 60;
}

public class GroupRequest
{
    [Required, StringLength(100)] public string Name { get; set; } = default!;
    [StringLength(1000)] public string? Description { get; set; }
    [Required] public Guid GradeId { get; set; }
    [Required] public Guid SubjectId { get; set; }
    public TeachingMode Mode { get; set; }
    [Range(1, 500)] public int MaxStudents { get; set; } = 10;
    [Range(0, 1000000)] public decimal Price { get; set; }
    public GroupStatus Status { get; set; } = GroupStatus.Active;
    public List<GroupSlotRequest> Slots { get; set; } = new();
}

public class AddGroupStudentsRequest
{
    public List<Guid> StudentIds { get; set; } = new();
}

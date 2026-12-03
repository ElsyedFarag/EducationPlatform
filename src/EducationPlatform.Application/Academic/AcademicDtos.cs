using System.ComponentModel.DataAnnotations;

namespace EducationPlatform.Application.Academic;

public record AcademicYearDto(Guid Id, string Name, DateOnly StartDate, DateOnly EndDate, bool IsCurrent);

public class AcademicYearRequest
{
    [Required, StringLength(50)] public string Name { get; set; } = default!;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public bool IsCurrent { get; set; }
}

public record GradeDto(Guid Id, string Name, string? Stage, int SortOrder, bool IsActive, IReadOnlyList<Guid> SubjectIds);

public class GradeRequest
{
    [Required, StringLength(100)] public string Name { get; set; } = default!;
    [StringLength(100)] public string? Stage { get; set; }
    [Range(0, 1000)] public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

public record SubjectDto(Guid Id, string Name, string? Description, bool IsActive);

public class SubjectRequest
{
    [Required, StringLength(100)] public string Name { get; set; } = default!;
    [StringLength(1000)] public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
}

public class SetGradeSubjectsRequest
{
    public List<Guid> SubjectIds { get; set; } = new();
}

public record SeedDefaultsResult(int GradesAdded, bool YearAdded);

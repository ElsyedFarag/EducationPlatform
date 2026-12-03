using System.ComponentModel.DataAnnotations;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.People;

public record ParentSummaryDto(Guid Id, string FullName, string Email, string? PhoneNumber);

public record StudentListItemDto(
    Guid Id, Guid UserId, string FullName, string Email, string? PhoneNumber,
    Guid? GradeId, string? GradeName, Guid? AcademicYearId, string? AcademicYearName,
    AccountStatus Status, DateTimeOffset CreatedAt, int ParentsCount);

public record StudentDetailDto(
    Guid Id, Guid UserId, string FullName, string Email, string? PhoneNumber,
    Guid? GradeId, string? GradeName, Guid? AcademicYearId, string? AcademicYearName,
    AccountStatus Status, DateTimeOffset CreatedAt, int ParentsCount,
    string? TeacherNotes, IReadOnlyList<ParentSummaryDto> Parents);

public class CreateStudentRequest
{
    [Required, StringLength(200, MinimumLength = 3)] public string FullName { get; set; } = default!;
    [Required, EmailAddress, StringLength(256)] public string Email { get; set; } = default!;
    [Phone, StringLength(30)] public string? PhoneNumber { get; set; }
    [Required, StringLength(100, MinimumLength = 8)] public string Password { get; set; } = default!;
    public Guid? GradeId { get; set; }
    public Guid? AcademicYearId { get; set; }
    [StringLength(2000)] public string? TeacherNotes { get; set; }
}

public class UpdateStudentRequest
{
    [Required, StringLength(200, MinimumLength = 3)] public string FullName { get; set; } = default!;
    [Phone, StringLength(30)] public string? PhoneNumber { get; set; }
    public Guid? GradeId { get; set; }
    public Guid? AcademicYearId { get; set; }
    [StringLength(2000)] public string? TeacherNotes { get; set; }
}

public record ParentDto(Guid Id, Guid UserId, string FullName, string Email, string? PhoneNumber,
    AccountStatus Status, int ChildrenCount);

public class CreateParentRequest
{
    [Required, StringLength(200, MinimumLength = 3)] public string FullName { get; set; } = default!;
    [Required, EmailAddress, StringLength(256)] public string Email { get; set; } = default!;
    [Phone, StringLength(30)] public string? PhoneNumber { get; set; }
    [Required, StringLength(100, MinimumLength = 8)] public string Password { get; set; } = default!;
}

public class UpdateParentRequest
{
    [Required, StringLength(200, MinimumLength = 3)] public string FullName { get; set; } = default!;
    [Phone, StringLength(30)] public string? PhoneNumber { get; set; }
}

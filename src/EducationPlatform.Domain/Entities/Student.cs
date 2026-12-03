using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

public class Student : BaseEntity
{
    public Guid UserId { get; set; }
    public string FullName { get; set; } = default!;
    public string? PhoneNumber { get; set; }
    public string? ProfileImagePath { get; set; }
    public string? TeacherNotes { get; set; }

    /// The parent (or the student with the parent's approval) agreed that the first name and picture may appear on the public honor board.
    public bool ShowcaseConsent { get; set; }

    public Guid? GradeId { get; set; }
    public Grade? Grade { get; set; }

    public Guid? AcademicYearId { get; set; }
    public AcademicYear? AcademicYear { get; set; }

    public ICollection<ParentStudent> Parents { get; set; } = new List<ParentStudent>();
}

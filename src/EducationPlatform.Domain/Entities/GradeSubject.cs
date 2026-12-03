namespace EducationPlatform.Domain.Entities;

public class GradeSubject
{
    public Guid GradeId { get; set; }
    public Grade Grade { get; set; } = default!;

    public Guid SubjectId { get; set; }
    public Subject Subject { get; set; } = default!;
}

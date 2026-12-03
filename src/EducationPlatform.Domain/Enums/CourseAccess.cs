namespace EducationPlatform.Domain.Enums;

/// Who may open a published course. Chosen by the teacher per course.
public enum CourseAccess
{
    /// Only students the teacher enrolled (subscribers). The default.
    Enrolled = 0,
    /// Any student with an approved account.
    Registered = 1,
    /// Everyone, even visitors without an account (lessons only; attachments still need an account).
    Public = 2
}

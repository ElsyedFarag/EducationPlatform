using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.PublicSite;

public record GradeOptionDto(Guid Id, string Name, string? Stage);
public record YearOptionDto(Guid Id, string Name, bool IsCurrent);
/// The choices a new student picks from on the sign-up form.
public record RegistrationOptionsDto(IReadOnlyList<GradeOptionDto> Grades, IReadOnlyList<YearOptionDto> Years);

public record PublicCourseDto(Guid Id, string Title, string? Description, string SubjectName, string GradeName, int LessonsCount);

public record PublicLessonSummaryDto(Guid Id, string Title, LessonType Type, int? VideoDurationMinutes);

public record PublicModuleDto(Guid Id, string Title, string? Description, IReadOnlyList<PublicLessonSummaryDto> Lessons);

public record PublicCourseDetailDto(
    Guid Id, string Title, string? Description, string SubjectName, string GradeName, int LessonsCount,
    IReadOnlyList<PublicModuleDto> Modules);

/// Attachments are deliberately absent: files need an account.
public record PublicLessonDto(
    Guid Id, Guid CourseId, string CourseTitle, string Title, LessonType Type,
    string? VideoUrl, int? VideoDurationMinutes, string? ExternalUrl, string? TextContent,
    Guid? PreviousLessonId, Guid? NextLessonId);

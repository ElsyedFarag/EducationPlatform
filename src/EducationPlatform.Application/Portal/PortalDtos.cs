using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Portal;

public record PortalProfileDto(string FullName, string Email, string? GradeName, string? AcademicYearName);

public record PortalCourseDto(
    Guid Id, string Title, string? Description, string SubjectName, string GradeName,
    DateOnly? StartDate, DateOnly? EndDate, int LessonsCount, int CompletedCount,
    CourseAccess Access, bool IsEnrolled);

public record PortalLessonSummaryDto(Guid Id, string Title, LessonType Type, int? VideoDurationMinutes, bool Completed, int AttachmentsCount);

public record PortalModuleDto(Guid Id, string Title, string? Description, IReadOnlyList<PortalLessonSummaryDto> Lessons);

public record PortalCourseDetailDto(
    Guid Id, string Title, string? Description, string SubjectName, string GradeName,
    DateOnly? StartDate, DateOnly? EndDate, int LessonsCount, int CompletedCount,
    IReadOnlyList<PortalModuleDto> Modules, CourseAccess Access, bool IsEnrolled);

public record PortalAttachmentDto(Guid Id, string FileName, long SizeBytes, bool AllowDownload, bool Viewable);

public record PortalLessonDto(
    Guid Id, Guid CourseId, string CourseTitle, string Title, LessonType Type,
    string? VideoUrl, int? VideoDurationMinutes, string? ExternalUrl, string? TextContent,
    bool Completed, IReadOnlyList<PortalAttachmentDto> Attachments,
    Guid? PreviousLessonId, Guid? NextLessonId);

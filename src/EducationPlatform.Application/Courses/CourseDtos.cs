using System.ComponentModel.DataAnnotations;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Courses;

public record CourseListItemDto(
    Guid Id, string Title, Guid GradeId, string GradeName, Guid SubjectId, string SubjectName,
    DateOnly? StartDate, DateOnly? EndDate, bool IsPublished,
    int ModulesCount, int LessonsCount, int EnrolledCount, CourseAccess Access);

public record LessonSummaryDto(Guid Id, string Title, LessonType Type, bool IsPublished, int SortOrder, int AttachmentsCount);

public record ModuleDto(Guid Id, string Title, string? Description, int SortOrder, IReadOnlyList<LessonSummaryDto> Lessons);

public record CourseDetailDto(
    Guid Id, string Title, string? Description, Guid GradeId, string GradeName, Guid SubjectId, string SubjectName,
    DateOnly? StartDate, DateOnly? EndDate, bool IsPublished, int EnrolledCount, DateTimeOffset CreatedAt,
    IReadOnlyList<ModuleDto> Modules, CourseAccess Access);

public class CourseRequest
{
    [Required, StringLength(200)] public string Title { get; set; } = default!;
    [StringLength(2000)] public string? Description { get; set; }
    [Required] public Guid GradeId { get; set; }
    [Required] public Guid SubjectId { get; set; }
    public DateOnly? StartDate { get; set; }
    public DateOnly? EndDate { get; set; }
    public bool IsPublished { get; set; }
    public CourseAccess Access { get; set; } = CourseAccess.Enrolled;
}

public class ModuleRequest
{
    [Required, StringLength(200)] public string Title { get; set; } = default!;
    [StringLength(1000)] public string? Description { get; set; }
}

public class ReorderRequest
{
    public List<Guid> Ids { get; set; } = new();
}

public class SetPublishedRequest
{
    public bool IsPublished { get; set; }
}

public record EnrolledStudentDto(Guid Id, string FullName, string Email, string? GradeName, AccountStatus Status, DateTimeOffset EnrolledAt);

public class EnrollStudentsRequest
{
    public List<Guid> StudentIds { get; set; } = new();
}

// ---- lessons ----
public record AttachmentDto(Guid Id, string FileName, string ContentType, long SizeBytes, bool AllowDownload, DateTimeOffset CreatedAt);

public record LessonDto(
    Guid Id, Guid ModuleId, Guid CourseId, string Title, LessonType Type,
    string? VideoUrl, int? VideoDurationMinutes, string? ExternalUrl, string? TextContent,
    bool IsPublished, int SortOrder, IReadOnlyList<AttachmentDto> Attachments);

public class LessonRequest
{
    [Required, StringLength(200)] public string Title { get; set; } = default!;
    public LessonType Type { get; set; }
    [StringLength(1000)] public string? VideoUrl { get; set; }
    [Range(1, 1000)] public int? VideoDurationMinutes { get; set; }
    [StringLength(1000)] public string? ExternalUrl { get; set; }
    [StringLength(20000)] public string? TextContent { get; set; }
    public bool IsPublished { get; set; }
}

public class SetAttachmentDownloadRequest
{
    public bool AllowDownload { get; set; }
}

public record AttachmentFile(string FileName, string ContentType, Stream Content);

using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Assignments;

public record FileDto(Guid Id, string FileName, string ContentType, long SizeBytes);

/// An uploaded file handed to a service (the stream is owned by the caller).
public record NewFile(Stream Content, string FileName, long Length);

public record FileContent(string FileName, string ContentType, Stream Content);

// ---------- teacher ----------
public record AssignmentListItemDto(
    Guid Id, string Title, Guid? GroupId, string? GroupName, Guid? CourseId, string? CourseTitle,
    DateTimeOffset DueAt, decimal MaxScore, bool IsPublished,
    int TotalStudents, int SubmittedCount, int GradedCount);

public record SubmissionRowDto(
    Guid StudentId, string StudentName, AssignmentSubmissionStatus Status,
    DateTimeOffset? SubmittedAt, bool IsLate, decimal? Score);

public record AssignmentDetailDto(
    Guid Id, string Title, string? Description, Guid? GroupId, string? GroupName, Guid? CourseId, string? CourseTitle,
    DateTimeOffset DueAt, decimal MaxScore, bool IsPublished,
    IReadOnlyList<FileDto> Attachments, IReadOnlyList<SubmissionRowDto> Submissions);

public record SubmissionDetailDto(
    Guid AssignmentId, Guid StudentId, string StudentName, AssignmentSubmissionStatus Status,
    string? TextAnswer, DateTimeOffset? SubmittedAt, bool IsLate,
    decimal? Score, string? Feedback, DateTimeOffset? GradedAt, decimal MaxScore,
    IReadOnlyList<FileDto> Files);

/// Exactly one of GroupId / CourseId on create. The target cannot be changed afterwards.
public record AssignmentRequest(
    string Title, string? Description, Guid? GroupId, Guid? CourseId,
    DateTimeOffset DueAt, decimal MaxScore, bool IsPublished);

public record GradeSubmissionRequest(decimal Score, string? Feedback);

// ---------- student ----------
public record StudentAssignmentListItemDto(
    Guid Id, string Title, string? SubjectOrCourse, DateTimeOffset DueAt, decimal MaxScore,
    AssignmentSubmissionStatus Status, DateTimeOffset? SubmittedAt, decimal? Score);

public record StudentSubmissionDto(
    string? TextAnswer, DateTimeOffset SubmittedAt, bool IsLate,
    decimal? Score, string? Feedback, DateTimeOffset? GradedAt, IReadOnlyList<FileDto> Files);

public record StudentAssignmentDto(
    Guid Id, string Title, string? Description, string? SubjectOrCourse, DateTimeOffset DueAt, decimal MaxScore,
    AssignmentSubmissionStatus Status, bool CanSubmit, bool CanEdit,
    IReadOnlyList<FileDto> Attachments, StudentSubmissionDto? Submission);

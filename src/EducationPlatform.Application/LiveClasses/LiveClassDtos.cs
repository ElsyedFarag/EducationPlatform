using System.ComponentModel.DataAnnotations;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.LiveClasses;

public record LiveClassListItemDto(
    Guid Id, string? Title, string SubjectName, Guid? GroupId, string? GroupName,
    DateTimeOffset StartsAt, int DurationMinutes, TeachingMode Mode, LiveClassStatus Status,
    int ParticipantsCount, int RecordedCount);

public record ParticipantDto(Guid StudentId, string FullName, AttendanceStatus? Status, string? Note);

public record LiveClassDetailDto(
    Guid Id, string? Title, Guid SubjectId, string SubjectName, Guid? GroupId, string? GroupName,
    DateTimeOffset StartsAt, int DurationMinutes, TeachingMode Mode, string? MeetingUrl, string? Location,
    LiveClassStatus Status, string? Notes, DateTimeOffset CreatedAt, IReadOnlyList<ParticipantDto> Participants,
    string? RecordingUrl = null, string? CheckInCode = null, DateTimeOffset? CheckInExpiresAt = null);

public record CheckInDto(string Code, DateTimeOffset ExpiresAt);

public class OpenCheckInRequest
{
    [Range(1, 120)] public int Minutes { get; set; } = 15;
}

public class LiveClassRequest
{
    [StringLength(200)] public string? Title { get; set; }
    [Required] public Guid SubjectId { get; set; }
    public Guid? GroupId { get; set; }
    public DateTimeOffset StartsAt { get; set; }
    [Range(15, 480)] public int DurationMinutes { get; set; } = 60;
    public TeachingMode Mode { get; set; }
    [StringLength(1000)] public string? MeetingUrl { get; set; }
    [StringLength(300)] public string? Location { get; set; }
    [StringLength(2000)] public string? Notes { get; set; }
    [StringLength(1000)] public string? RecordingUrl { get; set; }
    /// Set by the client after the teacher confirmed a schedule-overlap warning.
    public bool IgnoreConflicts { get; set; }
}

/// Creates the group's classes for the next N weeks from its weekly slots.
public class GenerateClassesRequest
{
    [Required] public Guid GroupId { get; set; }
    /// First day to generate from (Saudi date). Default: today.
    public DateOnly? From { get; set; }
    [Range(1, 8)] public int Weeks { get; set; } = 4;
    /// Same meeting link for all generated classes (optional; ignored for in-person groups).
    [StringLength(1000)] public string? MeetingUrl { get; set; }
}

public record GenerateClassesResult(int Created, int AlreadyExisted, int Conflicts);

public class SetLiveClassStatusRequest
{
    public LiveClassStatus Status { get; set; }
}

public class AddParticipantsRequest
{
    public List<Guid> StudentIds { get; set; } = new();
}

public class AttendanceRecordRequest
{
    public Guid StudentId { get; set; }
    public AttendanceStatus Status { get; set; }
    [StringLength(500)] public string? Note { get; set; }
}

public class SaveAttendanceRequest
{
    public List<AttendanceRecordRequest> Records { get; set; } = new();
}

public record AttendanceReportRowDto(
    Guid StudentId, string FullName, int Present, int Absent, int Late, int Excused, decimal? RatePercent);

/// RatePercent = (Present + Late) / (Present + Late + Absent); excused absences are left out of the rate.
public record AttendanceReportDto(string Month, int ClassesCount, IReadOnlyList<AttendanceReportRowDto> Rows);

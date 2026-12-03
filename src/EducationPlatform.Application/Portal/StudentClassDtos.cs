using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Portal;

/// Note: the meeting URL is deliberately NOT part of this DTO - it is only handed out by the join endpoint.
public record StudentClassDto(
    Guid Id, string? Title, string SubjectName, string? GroupName,
    DateTimeOffset StartsAt, int DurationMinutes, TeachingMode Mode, LiveClassStatus Status,
    string? Location, bool HasMeetingLink, AttendanceStatus? MyAttendance,
    string? RecordingUrl = null);

public class CheckInRequest
{
    [System.ComponentModel.DataAnnotations.Required, System.ComponentModel.DataAnnotations.StringLength(6, MinimumLength = 6)]
    public string Code { get; set; } = "";
}

public record CheckInResultDto(AttendanceStatus Status);

public record JoinInfoDto(string MeetingUrl);

public record MyAttendanceRecordDto(Guid ClassId, string? Title, string SubjectName, DateTimeOffset StartsAt, AttendanceStatus Status);

public record MyAttendanceDto(int Present, int Absent, int Late, int Excused, decimal? RatePercent, IReadOnlyList<MyAttendanceRecordDto> Records);

using EducationPlatform.Domain.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Domain.Entities;

public class LiveClass : BaseEntity
{
    public string? Title { get; set; }

    public Guid SubjectId { get; set; }
    public Subject Subject { get; set; } = default!;

    public Guid? GroupId { get; set; }
    public Group? Group { get; set; }

    public DateTimeOffset StartsAt { get; set; }      // stored in UTC, displayed in Saudi time
    public int DurationMinutes { get; set; }
    public TeachingMode Mode { get; set; }
    public string? MeetingUrl { get; set; }           // never sent to students before the join window opens
    public string? Location { get; set; }
    public LiveClassStatus Status { get; set; } = LiveClassStatus.Scheduled;
    public string? Notes { get; set; }                // teacher's notes after the class
    public string? RecordingUrl { get; set; }         // link to a recording (Drive / YouTube unlisted ...), shown to participants after the class
    public string? CheckInCode { get; set; }          // 6 digits, only valid until CheckInExpiresAt
    public DateTimeOffset? CheckInExpiresAt { get; set; }

    public ICollection<LiveClassStudent> Students { get; set; } = new List<LiveClassStudent>();
    public ICollection<Attendance> AttendanceRecords { get; set; } = new List<Attendance>();
}

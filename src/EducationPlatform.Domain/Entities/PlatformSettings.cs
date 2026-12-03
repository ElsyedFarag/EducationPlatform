using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

/// One row for the whole platform (single teacher). Missing row = defaults below.
public class PlatformSettings : BaseEntity
{
    /// true: a new student account is active immediately. false: the teacher must approve it first.
    public bool AutoApproveStudents { get; set; } = true;

    /// true: a student can only join a group's class (link / check-in) when that month's payment is approved.
    public bool RequirePaymentForClasses { get; set; }

    // Public profile shown on the home page. The teacher edits these from the dashboard.
    public string? TeacherName { get; set; }
    public string? Subject { get; set; }
    public string? Stages { get; set; }
    public string? Bio { get; set; }
    public string? WhatsApp { get; set; }          // digits only, with country code
    public string? ContactEmail { get; set; }
    public string? StatsRaw { get; set; }          // "10+|سنوات خبرة;500+|طالب"
    public string? PhotoStoredName { get; set; }
    public string? PhotoContentType { get; set; }
    public DateTimeOffset? ProfileUpdatedAt { get; set; }
}

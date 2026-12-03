using System.ComponentModel.DataAnnotations;

namespace EducationPlatform.Application.Settings;

public record PlatformSettingsDto(bool AutoApproveStudents, bool RequirePaymentForClasses);

/// Each field is optional: only what is sent changes.
public class UpdatePlatformSettingsRequest
{
    public bool? AutoApproveStudents { get; set; }
    public bool? RequirePaymentForClasses { get; set; }
}

public record StatDto(string Value, string Label);

/// What the home page shows. Public: contains nothing private.
public record SiteProfileDto(
    string TeacherName, string Subject, string Stages, string Bio,
    string WhatsApp, string ContactEmail, IReadOnlyList<StatDto> Stats, string? PhotoUrl);

/// What the teacher edits (stats stay as one text so the form is simple).
public record SiteProfileEditDto(
    string TeacherName, string Subject, string Stages, string Bio,
    string WhatsApp, string ContactEmail, string Stats, string? PhotoUrl);

public class UpdateSiteProfileRequest
{
    [StringLength(100)] public string? TeacherName { get; set; }
    [StringLength(100)] public string? Subject { get; set; }
    [StringLength(200)] public string? Stages { get; set; }
    [StringLength(600)] public string? Bio { get; set; }
    [StringLength(30)] public string? WhatsApp { get; set; }
    [EmailAddress, StringLength(256)] public string? ContactEmail { get; set; }
    [StringLength(400)] public string? Stats { get; set; }
}

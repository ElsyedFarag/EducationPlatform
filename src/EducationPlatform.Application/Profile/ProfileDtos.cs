namespace EducationPlatform.Application.Profile;

/// "Teacher" | "Student" | "Parent"
public record MyProfileDto(string FullName, string Email, string? PhoneNumber, string Role, string? PhotoVersion, string? GradeName, string? AcademicYearName);

public class UpdateMyProfileRequest
{
    public string FullName { get; set; } = "";
    public string? PhoneNumber { get; set; }
}

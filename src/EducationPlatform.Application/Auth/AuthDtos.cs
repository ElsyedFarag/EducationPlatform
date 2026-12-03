using System.ComponentModel.DataAnnotations;

namespace EducationPlatform.Application.Auth;

public class RegisterStudentRequest
{
    [Required, StringLength(200, MinimumLength = 3)] public string FullName { get; set; } = default!;
    [Required, EmailAddress, StringLength(256)] public string Email { get; set; } = default!;
    [Phone, StringLength(30)] public string? PhoneNumber { get; set; }
    [Required, StringLength(100, MinimumLength = 8)] public string Password { get; set; } = default!;
    public Guid? GradeId { get; set; }          // الصف / المرحلة
    public Guid? AcademicYearId { get; set; }   // السنة الدراسية
    public string? CaptchaToken { get; set; }
}

public record RegisterResponse(string Message, bool AutoApproved, bool RequiresEmailConfirmation);

public class LoginRequest
{
    [Required, EmailAddress] public string Email { get; set; } = default!;
    [Required] public string Password { get; set; } = default!;
}

public class ChangePasswordRequest
{
    [Required] public string CurrentPassword { get; set; } = default!;
    [Required, StringLength(100, MinimumLength = 8)] public string NewPassword { get; set; } = default!;
}

public class ResetPasswordRequest
{
    [Required, StringLength(100, MinimumLength = 8)] public string NewPassword { get; set; } = default!;
}

public class ForgotPasswordRequest
{
    [Required, EmailAddress, StringLength(256)] public string Email { get; set; } = default!;
    public string? CaptchaToken { get; set; }
}

public class ConfirmEmailRequest
{
    [Required, EmailAddress, StringLength(256)] public string Email { get; set; } = default!;
    [Required, StringLength(2000)] public string Token { get; set; } = default!;
}

public class ResendConfirmationRequest
{
    [Required, EmailAddress, StringLength(256)] public string Email { get; set; } = default!;
    public string? CaptchaToken { get; set; }
}

public record AuthConfigDto(string? CaptchaSiteKey, bool EmailConfirmationRequired);

public class ResetPasswordWithTokenRequest
{
    [Required, EmailAddress, StringLength(256)] public string Email { get; set; } = default!;
    [Required, StringLength(2000)] public string Token { get; set; } = default!;
    [Required, StringLength(100, MinimumLength = 8)] public string NewPassword { get; set; } = default!;
}

public class RefreshRequest
{
    [Required] public string RefreshToken { get; set; } = default!;
}

public record AuthResponse(
    string AccessToken,
    DateTimeOffset AccessTokenExpiresAt,
    string RefreshToken,
    IReadOnlyList<string> Roles);

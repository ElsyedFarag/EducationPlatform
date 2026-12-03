using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Auth;

public interface IAuthService
{
    Task<ServiceResult<RegisterResponse>> RegisterStudentAsync(RegisterStudentRequest request, CancellationToken ct = default);
    Task<ServiceResult<AuthResponse>> LoginAsync(LoginRequest request, CancellationToken ct = default);
    Task<ServiceResult<AuthResponse>> RefreshAsync(string refreshToken, CancellationToken ct = default);
    Task<ServiceResult> LogoutAsync(string refreshToken, CancellationToken ct = default);
    /// Always succeeds from the caller's point of view, so it can't be used to discover which e-mails are registered.
    Task<ServiceResult> ConfirmEmailAsync(ConfirmEmailRequest request, CancellationToken ct = default);
    Task<ServiceResult> ResendConfirmationAsync(string email, CancellationToken ct = default);
    bool EmailConfirmationRequired { get; }
    Task<ServiceResult> ForgotPasswordAsync(string email, CancellationToken ct = default);
    Task<ServiceResult> ResetPasswordWithTokenAsync(ResetPasswordWithTokenRequest request, CancellationToken ct = default);
    /// Changes the caller's own password and ends every session (the caller signs in again).
    Task<ServiceResult> ChangePasswordAsync(Guid userId, ChangePasswordRequest request, CancellationToken ct = default);
}

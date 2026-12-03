namespace EducationPlatform.Application.Security;

public interface ICaptchaVerifier
{
    /// True when CAPTCHA is not configured (development) or the token is valid.
    Task<bool> VerifyAsync(string? token, string? remoteIp, CancellationToken ct = default);
    /// Public site key for the browser widget; null when CAPTCHA is off.
    string? SiteKey { get; }
}

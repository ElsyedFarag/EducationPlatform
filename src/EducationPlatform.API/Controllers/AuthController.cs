using System.Security.Claims;
using EducationPlatform.Application.Auth;
using EducationPlatform.Application.Common;
using EducationPlatform.Application.Security;
using EducationPlatform.Infrastructure.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

namespace EducationPlatform.API.Controllers;

[Route("api/auth")]
public class AuthController : ApiControllerBase
{
    // The refresh token never reaches JavaScript: it lives in an httpOnly cookie scoped to /api/auth.
    private const string RefreshCookie = "ep_rt";

    private readonly IAuthService _auth;
    private readonly ICaptchaVerifier _captcha;
    private readonly JwtSettings _jwt;

    public AuthController(IAuthService auth, ICaptchaVerifier captcha, IOptions<JwtSettings> jwt)
    {
        _auth = auth; _captcha = captcha; _jwt = jwt.Value;
    }

    private Task<bool> CaptchaOkAsync(string? token, CancellationToken ct) =>
        _captcha.VerifyAsync(token, HttpContext.Connection.RemoteIpAddress?.ToString(), ct);

    private IActionResult CaptchaFailed() => Fail(ErrorCodes.CaptchaFailed, "تعذر التحقق من أنك إنسان. أعد المحاولة");

    private void SetRefreshCookie(string token) =>
        Response.Cookies.Append(RefreshCookie, token, new CookieOptions
        {
            HttpOnly = true,
            Secure = Request.IsHttps,
            SameSite = SameSiteMode.Lax,
            Path = "/api/auth",
            Expires = DateTimeOffset.UtcNow.AddDays(_jwt.RefreshTokenDays),
            IsEssential = true
        });

    private void ClearRefreshCookie() =>
        Response.Cookies.Delete(RefreshCookie, new CookieOptions { Path = "/api/auth", HttpOnly = true, Secure = Request.IsHttps, SameSite = SameSiteMode.Lax });

    private IActionResult TokensResponse(AuthResponse r)
    {
        SetRefreshCookie(r.RefreshToken);
        return Ok(new { r.AccessToken, r.AccessTokenExpiresAt, r.Roles }); // no refresh token in the body
    }

    [HttpGet("config")]
    public IActionResult Config() => Ok(new AuthConfigDto(_captcha.SiteKey, _auth.EmailConfirmationRequired));

    [HttpPost("register"), EnableRateLimiting("auth")]
    public async Task<IActionResult> Register(RegisterStudentRequest req, CancellationToken ct)
    {
        if (!await CaptchaOkAsync(req.CaptchaToken, ct)) return CaptchaFailed();
        var r = await _auth.RegisterStudentAsync(req, ct);
        return r.Succeeded ? StatusCode(201, r.Data) : Fail(r.ErrorCode, r.Message);
    }

    [HttpPost("confirm-email"), EnableRateLimiting("auth")]
    public async Task<IActionResult> ConfirmEmail(ConfirmEmailRequest req, CancellationToken ct)
    {
        var r = await _auth.ConfirmEmailAsync(req, ct);
        return r.Succeeded ? NoContent() : Fail(r.ErrorCode, r.Message);
    }

    [HttpPost("resend-confirmation"), EnableRateLimiting("auth")]
    public async Task<IActionResult> ResendConfirmation(ResendConfirmationRequest req, CancellationToken ct)
    {
        if (!await CaptchaOkAsync(req.CaptchaToken, ct)) return CaptchaFailed();
        await _auth.ResendConfirmationAsync(req.Email, ct);
        return Ok(new { message = "إذا كان البريد مسجلاً وغير مؤكَّد فقد أرسلنا إليه رابط التأكيد" });
    }

    [HttpPost("login"), EnableRateLimiting("auth")]
    public async Task<IActionResult> Login(LoginRequest req, CancellationToken ct)
    {
        var r = await _auth.LoginAsync(req, ct);
        return r.Succeeded ? TokensResponse(r.Data!) : Fail(r.ErrorCode, r.Message);
    }

    [HttpPost("refresh"), EnableRateLimiting("auth")]
    public async Task<IActionResult> Refresh(CancellationToken ct)
    {
        var token = Request.Cookies[RefreshCookie];
        if (string.IsNullOrEmpty(token)) return Fail(ErrorCodes.InvalidRefreshToken, "الجلسة غير صالحة، سجّل الدخول من جديد");

        var r = await _auth.RefreshAsync(token, ct);
        if (r.Succeeded) return TokensResponse(r.Data!);
        ClearRefreshCookie();
        return Fail(r.ErrorCode, r.Message);
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout(CancellationToken ct)
    {
        var token = Request.Cookies[RefreshCookie];
        if (!string.IsNullOrEmpty(token)) await _auth.LogoutAsync(token, ct);
        ClearRefreshCookie();
        return NoContent();
    }

    [HttpPost("forgot-password"), EnableRateLimiting("auth")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordRequest req, CancellationToken ct)
    {
        if (!await CaptchaOkAsync(req.CaptchaToken, ct)) return CaptchaFailed();
        await _auth.ForgotPasswordAsync(req.Email, ct);
        return Ok(new { message = "إذا كان البريد مسجلاً لدينا فقد أرسلنا إليه رابط الاستعادة" });
    }

    [HttpPost("reset-password"), EnableRateLimiting("auth")]
    public async Task<IActionResult> ResetPassword(ResetPasswordWithTokenRequest req, CancellationToken ct)
    {
        var r = await _auth.ResetPasswordWithTokenAsync(req, ct);
        if (!r.Succeeded) return Fail(r.ErrorCode, r.Message);
        ClearRefreshCookie();
        return NoContent();
    }

    [HttpPost("change-password"), Authorize, EnableRateLimiting("auth")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest req, CancellationToken ct)
    {
        var r = await _auth.ChangePasswordAsync(CurrentUserId, req, ct);
        if (!r.Succeeded) return Fail(r.ErrorCode, r.Message);
        ClearRefreshCookie();
        return NoContent();
    }

    [HttpGet("me"), Authorize]
    public IActionResult Me() => Ok(new
    {
        id = CurrentUserId,
        email = User.FindFirstValue(ClaimTypes.Email),
        roles = User.FindAll(ClaimTypes.Role).Select(c => c.Value)
    });
}

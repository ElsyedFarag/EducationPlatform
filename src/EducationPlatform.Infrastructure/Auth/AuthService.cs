using EducationPlatform.Application.Email;
using EducationPlatform.Application.Notifications;
using EducationPlatform.Infrastructure.Email;
using EducationPlatform.Application.Auth;
using EducationPlatform.Application.Common;
using EducationPlatform.Domain.Constants;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Identity;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace EducationPlatform.Infrastructure.Auth;

public class AuthService : IAuthService
{
    private readonly UserManager<ApplicationUser> _users;
    private readonly AppDbContext _db;
    private readonly TokenService _tokens;
    private readonly JwtSettings _jwt;
    private readonly INotifier _notify;
    private readonly IEmailSender _email;
    private readonly AppSettings _app;
    private readonly EmailSettings _emailCfg;
    private readonly Microsoft.Extensions.Logging.ILogger<AuthService> _log;

    public AuthService(UserManager<ApplicationUser> users, AppDbContext db,
        TokenService tokens, IOptions<JwtSettings> jwt, INotifier notify,
        IEmailSender email, IOptions<AppSettings> app, IOptions<EmailSettings> emailCfg,
        Microsoft.Extensions.Logging.ILogger<AuthService> log)
    {
        _log = log;
        _users = users; _db = db; _tokens = tokens; _jwt = jwt.Value; _notify = notify; _email = email; _app = app.Value; _emailCfg = emailCfg.Value;
    }

    public async Task<ServiceResult<RegisterResponse>> RegisterStudentAsync(RegisterStudentRequest req, CancellationToken ct = default)
    {
        var email = req.Email.Trim();
        if (await _users.FindByEmailAsync(email) is not null)
            return ServiceResult<RegisterResponse>.Fail(ErrorCodes.EmailTaken, "البريد الإلكتروني مستخدم بالفعل");

        // Grade and academic year are required whenever the teacher has defined any.
        var gradeOk = await _db.Set<Grade>().AnyAsync(g => g.Id == req.GradeId && g.IsActive, ct);
        if (!gradeOk && await _db.Set<Grade>().AnyAsync(g => g.IsActive, ct))
            return ServiceResult<RegisterResponse>.Fail(ErrorCodes.ValidationFailed, "اختر الصف الدراسي");
        var yearOk = await _db.Set<AcademicYear>().AnyAsync(y => y.Id == req.AcademicYearId, ct);
        if (!yearOk && await _db.Set<AcademicYear>().AnyAsync(ct))
            return ServiceResult<RegisterResponse>.Fail(ErrorCodes.ValidationFailed, "اختر السنة الدراسية");

        var autoApprove = (await _db.Set<PlatformSettings>().AsNoTracking().FirstOrDefaultAsync(ct))?.AutoApproveStudents
                          ?? new PlatformSettings().AutoApproveStudents;

        await using var tx = await _db.Database.BeginTransactionAsync(ct);

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(), UserName = email, Email = email,
            // When e-mail can be sent, the address must be proven before the first login.
            EmailConfirmed = !EmailConfirmationRequired,
            Status = autoApprove ? AccountStatus.Approved : AccountStatus.Pending
        };
        var created = await _users.CreateAsync(user, req.Password);
        if (!created.Succeeded)
            return ServiceResult<RegisterResponse>.Fail(ErrorCodes.ValidationFailed,
                string.Join(" | ", created.Errors.Select(e => e.Description)));

        var inRole = await _users.AddToRoleAsync(user, Roles.Student);
        if (!inRole.Succeeded)
            return ServiceResult<RegisterResponse>.Fail(ErrorCodes.ValidationFailed, "تعذر إنشاء الحساب");

        _db.Students.Add(new Student
        {
            UserId = user.Id,
            FullName = req.FullName.Trim(),
            PhoneNumber = req.PhoneNumber?.Trim(),
            GradeId = gradeOk ? req.GradeId : null,
            AcademicYearId = yearOk ? req.AcademicYearId : null
        });
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        var name = req.FullName.Trim();
        if (EmailConfirmationRequired)
        {
            await SendConfirmationAsync(user, name, ct);
            await _notify.NotifyTeacherAsync(NotificationType.RegistrationPending,
                autoApprove ? "انضم طالب جديد" : "طلب تسجيل طالب جديد", name, autoApprove ? "/admin/students" : "/admin/registrations", ct);
            return ServiceResult<RegisterResponse>.Ok(new RegisterResponse(
                "تم إنشاء حسابك. أرسلنا رابط تأكيد إلى بريدك، اضغط عليه ثم سجّل الدخول", autoApprove, true));
        }
        if (autoApprove)
        {
            var (subj, html) = EmailTemplates.AccountApproved(_app, name, $"{_app.BaseUrl.TrimEnd('/')}/login");
            await _email.SendAsync(email, subj, html, ct);
            await _notify.NotifyTeacherAsync(NotificationType.RegistrationPending, "انضم طالب جديد", name, "/admin/students", ct);
            return ServiceResult<RegisterResponse>.Ok(new RegisterResponse("تم إنشاء حسابك بنجاح", true, false));
        }

        var (subject, body) = EmailTemplates.RegistrationReceived(_app, name);
        await _email.SendAsync(email, subject, body, ct);
        await _notify.NotifyTeacherAsync(NotificationType.RegistrationPending, "طلب تسجيل طالب جديد", name, "/admin/registrations", ct);
        return ServiceResult<RegisterResponse>.Ok(new RegisterResponse("تم استلام طلب التسجيل وهو بانتظار موافقة المدرس", false, false));
    }

    public async Task<ServiceResult<AuthResponse>> LoginAsync(LoginRequest req, CancellationToken ct = default)
    {
        var invalid = ServiceResult<AuthResponse>.Fail(ErrorCodes.InvalidCredentials, "البريد أو كلمة المرور غير صحيحة");

        var user = await _users.FindByEmailAsync(req.Email.Trim());
        if (user is null) return invalid;

        if (await _users.IsLockedOutAsync(user))
        {
            _log.LogWarning("Login blocked: account {UserId} is locked out", user.Id);
            return ServiceResult<AuthResponse>.Fail(ErrorCodes.LockedOut, "تم قفل الحساب مؤقتاً بسبب محاولات فاشلة، حاول لاحقاً");
        }

        if (!await _users.CheckPasswordAsync(user, req.Password))
        {
            await _users.AccessFailedAsync(user);
            _log.LogWarning("Failed login for account {UserId}", user.Id);
            return invalid;
        }
        await _users.ResetAccessFailedCountAsync(user);

        if (!user.EmailConfirmed)
            return ServiceResult<AuthResponse>.Fail(ErrorCodes.EmailNotConfirmed, "أكّد بريدك الإلكتروني أولاً من الرسالة التي أرسلناها إليك");

        // Status is checked only AFTER the password is correct, so it isn't leaked to guessers.
        var blocked = CheckStatus(user);
        if (blocked is not null) return blocked;

        return ServiceResult<AuthResponse>.Ok(await IssueAsync(user, ct));
    }

    public async Task<ServiceResult<AuthResponse>> RefreshAsync(string refreshToken, CancellationToken ct = default)
    {
        var invalid = ServiceResult<AuthResponse>.Fail(ErrorCodes.InvalidRefreshToken, "الجلسة غير صالحة، سجّل الدخول من جديد");

        var hash = TokenService.Hash(refreshToken);
        var stored = await _db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash, ct);
        if (stored is null) return invalid;

        if (stored.RevokedAt is not null)
        {
            // A token that was rotated a moment ago is a race, not theft: a page reload or a second tab sent the
            // cookie before it picked up the new one. Let it through (it gets a fresh pair) instead of logging everyone out.
            var raced = stored.RotatedAt is not null && stored.RotatedAt > DateTimeOffset.UtcNow.AddSeconds(-30);
            if (!raced)
            {
                // A revoked token was used again later -> possible theft: kill every session of this user.
                await RevokeAllAsync(stored.UserId, ct);
                return invalid;
            }
        }
        if (stored.ExpiresAt <= DateTimeOffset.UtcNow) return invalid;

        var user = await _users.FindByIdAsync(stored.UserId.ToString());
        if (user is null || user.Status != AccountStatus.Approved) return invalid;

        if (stored.RevokedAt is null)
        {
            stored.RevokedAt = DateTimeOffset.UtcNow; // rotation: old token dies, new one is issued
            stored.RotatedAt = stored.RevokedAt;
        }
        return ServiceResult<AuthResponse>.Ok(await IssueAsync(user, ct));
    }

    public async Task<ServiceResult> LogoutAsync(string refreshToken, CancellationToken ct = default)
    {
        var hash = TokenService.Hash(refreshToken);
        var stored = await _db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash, ct);
        if (stored is not null && stored.RevokedAt is null)
        {
            stored.RevokedAt = DateTimeOffset.UtcNow;
            await _db.SaveChangesAsync(ct);
        }
        return ServiceResult.Ok();
    }

    public bool EmailConfirmationRequired => _emailCfg.IsConfigured;

    private async Task SendConfirmationAsync(ApplicationUser user, string name, CancellationToken ct)
    {
        var token = await _users.GenerateEmailConfirmationTokenAsync(user);
        var link = $"{_app.BaseUrl.TrimEnd('/')}/confirm-email?email={Uri.EscapeDataString(user.Email!)}&token={Uri.EscapeDataString(ToBase64Url(token))}";
        var (subject, html) = EmailTemplates.ConfirmEmail(_app, name, link);
        await _email.SendAsync(user.Email!, subject, html, ct);
    }

    public async Task<ServiceResult> ConfirmEmailAsync(ConfirmEmailRequest req, CancellationToken ct = default)
    {
        var invalid = ServiceResult.Fail(ErrorCodes.ValidationFailed, "رابط التأكيد غير صالح أو منتهي. اطلب رابطاً جديداً من شاشة الدخول");
        var user = await _users.FindByEmailAsync(req.Email.Trim());
        if (user is null) return invalid;
        if (user.EmailConfirmed) return ServiceResult.Ok();

        string token;
        try { token = FromBase64Url(req.Token); } catch (FormatException) { return invalid; }
        var res = await _users.ConfirmEmailAsync(user, token);
        if (!res.Succeeded) return invalid;

        if (user.Status == AccountStatus.Approved)
        {
            var (subject, html) = EmailTemplates.AccountApproved(_app, await DisplayNameAsync(user, ct), $"{_app.BaseUrl.TrimEnd('/')}/login");
            await _email.SendAsync(user.Email!, subject, html, ct);
        }
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> ResendConfirmationAsync(string email, CancellationToken ct = default)
    {
        var user = await _users.FindByEmailAsync(email.Trim());
        // Same answer for unknown / already confirmed addresses.
        if (user is not null && !user.EmailConfirmed && EmailConfirmationRequired)
            await SendConfirmationAsync(user, await DisplayNameAsync(user, ct), ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> ForgotPasswordAsync(string email, CancellationToken ct = default)
    {
        var user = await _users.FindByEmailAsync(email.Trim());
        // Same answer whether or not the account exists (and only active accounts get a link).
        if (user is null || user.Status != AccountStatus.Approved) return ServiceResult.Ok();

        var token = await _users.GeneratePasswordResetTokenAsync(user);
        var link = $"{_app.BaseUrl.TrimEnd('/')}/reset-password?email={Uri.EscapeDataString(user.Email!)}&token={Uri.EscapeDataString(ToBase64Url(token))}";
        var name = await DisplayNameAsync(user, ct);
        var (subject, html) = EmailTemplates.PasswordReset(_app, name, link);
        await _email.SendAsync(user.Email!, subject, html, ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> ResetPasswordWithTokenAsync(ResetPasswordWithTokenRequest req, CancellationToken ct = default)
    {
        var invalid = ServiceResult.Fail(ErrorCodes.ValidationFailed, "رابط الاستعادة غير صالح أو منتهي. اطلب رابطاً جديداً");
        var user = await _users.FindByEmailAsync(req.Email.Trim());
        if (user is null || user.Status != AccountStatus.Approved) return invalid;

        string token;
        try { token = FromBase64Url(req.Token); } catch (FormatException) { return invalid; }

        var res = await _users.ResetPasswordAsync(user, token, req.NewPassword);
        if (!res.Succeeded)
        {
            // Password-policy problems are the user's to fix; anything else (bad/expired token) is "invalid link".
            var policy = res.Errors.Where(e => e.Code.StartsWith("Password")).Select(e => e.Description).ToList();
            return policy.Count > 0 ? ServiceResult.Fail(ErrorCodes.ValidationFailed, string.Join(" | ", policy)) : invalid;
        }

        await _users.SetLockoutEndDateAsync(user, null);
        await _users.ResetAccessFailedCountAsync(user);
        if (!user.EmailConfirmed) { user.EmailConfirmed = true; await _users.UpdateAsync(user); } // the link reached their inbox
        _db.AuditLogs.Add(new AuditLog
        {
            ActorUserId = user.Id, Action = "Auth.ResetPasswordByEmail", EntityType = "User", EntityId = user.Id.ToString(), Details = ""
        });
        await RevokeAllAsync(user.Id, ct);

        var (subject, html) = EmailTemplates.PasswordChanged(_app, await DisplayNameAsync(user, ct));
        await _email.SendAsync(user.Email!, subject, html, ct);
        return ServiceResult.Ok();
    }

    private async Task<string> DisplayNameAsync(ApplicationUser user, CancellationToken ct) =>
        await _db.Students.AsNoTracking().Where(s => s.UserId == user.Id).Select(s => s.FullName).FirstOrDefaultAsync(ct)
        ?? await _db.Parents.AsNoTracking().Where(p => p.UserId == user.Id).Select(p => p.FullName).FirstOrDefaultAsync(ct)
        ?? user.Email!;

    private static string ToBase64Url(string s) =>
        Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(s)).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    private static string FromBase64Url(string s)
    {
        var b = s.Replace('-', '+').Replace('_', '/');
        b = b.PadRight(b.Length + (4 - b.Length % 4) % 4, '=');
        return System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(b));
    }

    public async Task<ServiceResult> ChangePasswordAsync(Guid userId, ChangePasswordRequest req, CancellationToken ct = default)
    {
        var user = await _users.FindByIdAsync(userId.ToString());
        if (user is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الحساب غير موجود");

        if (await _users.IsLockedOutAsync(user))
            return ServiceResult.Fail(ErrorCodes.LockedOut, "تم قفل الحساب مؤقتاً بسبب محاولات فاشلة، حاول لاحقاً");

        // A wrong current password counts as a failed attempt, so this can't be used to guess passwords.
        if (!await _users.CheckPasswordAsync(user, req.CurrentPassword))
        {
            await _users.AccessFailedAsync(user);
            return ServiceResult.Fail(ErrorCodes.InvalidCredentials, "كلمة المرور الحالية غير صحيحة");
        }
        await _users.ResetAccessFailedCountAsync(user);

        if (req.NewPassword == req.CurrentPassword)
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "كلمة المرور الجديدة يجب أن تختلف عن الحالية");

        var changed = await _users.ChangePasswordAsync(user, req.CurrentPassword, req.NewPassword);
        if (!changed.Succeeded)
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, string.Join(" | ", changed.Errors.Select(e => e.Description)));

        _db.AuditLogs.Add(new AuditLog
        {
            ActorUserId = userId, Action = "Auth.ChangePassword", EntityType = "User", EntityId = userId.ToString(), Details = ""
        });
        await RevokeAllAsync(userId, ct); // also saves the audit row

        var (subject, html) = EmailTemplates.PasswordChanged(_app, await DisplayNameAsync(user, ct));
        await _email.SendAsync(user.Email!, subject, html, ct);
        return ServiceResult.Ok();
    }

    private async Task<AuthResponse> IssueAsync(ApplicationUser user, CancellationToken ct)
    {
        var roles = (await _users.GetRolesAsync(user)).ToList();
        var (access, expires) = _tokens.CreateAccessToken(user, roles);

        var raw = TokenService.GenerateRefreshToken();
        _db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = TokenService.Hash(raw),
            ExpiresAt = DateTimeOffset.UtcNow.AddDays(_jwt.RefreshTokenDays)
        });
        await _db.SaveChangesAsync(ct); // also persists the rotation done in RefreshAsync

        return new AuthResponse(access, expires, raw, roles);
    }

    private async Task RevokeAllAsync(Guid userId, CancellationToken ct)
    {
        var active = await _db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null).ToListAsync(ct);
        foreach (var t in active) t.RevokedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    private static ServiceResult<AuthResponse>? CheckStatus(ApplicationUser u) => u.Status switch
    {
        AccountStatus.Approved => null,
        AccountStatus.Pending => ServiceResult<AuthResponse>.Fail(ErrorCodes.AccountPending,
            "طلب التسجيل بانتظار موافقة المدرس"),
        AccountStatus.Rejected => ServiceResult<AuthResponse>.Fail(ErrorCodes.AccountRejected,
            string.IsNullOrWhiteSpace(u.RejectionReason)
                ? "تم رفض طلب التسجيل"
                : $"تم رفض طلب التسجيل. السبب: {u.RejectionReason}"),
        _ => ServiceResult<AuthResponse>.Fail(ErrorCodes.AccountSuspended, "الحساب موقوف، تواصل مع المدرس")
    };
}

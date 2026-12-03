using EducationPlatform.Application.Auth;
using EducationPlatform.Application.Common;
using EducationPlatform.Application.Email;
using EducationPlatform.Infrastructure.Email;
using Microsoft.Extensions.Options;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Infrastructure.Identity;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Auth;

public class AccountService : IAccountService
{
    private readonly AppDbContext _db;
    private readonly UserManager<ApplicationUser> _users;

    private readonly IEmailSender _email;
    private readonly AppSettings _app;

    public AccountService(AppDbContext db, UserManager<ApplicationUser> users, IEmailSender email, IOptions<AppSettings> app)
    {
        _db = db; _users = users; _email = email; _app = app.Value;
    }

    public async Task<ServiceResult> ResetStudentPasswordAsync(Guid studentId, string newPassword, Guid actorId, CancellationToken ct = default)
    {
        var userId = await _db.Set<Student>().AsNoTracking().Where(s => s.Id == studentId)
            .Select(s => (Guid?)s.UserId).FirstOrDefaultAsync(ct);
        return userId is null
            ? ServiceResult.Fail(ErrorCodes.NotFound, "الطالب غير موجود")
            : await ResetAsync(userId.Value, newPassword, actorId, "Student.ResetPassword", studentId, ct);
    }

    public async Task<ServiceResult> ResetParentPasswordAsync(Guid parentId, string newPassword, Guid actorId, CancellationToken ct = default)
    {
        var userId = await _db.Set<Parent>().AsNoTracking().Where(p => p.Id == parentId)
            .Select(p => (Guid?)p.UserId).FirstOrDefaultAsync(ct);
        return userId is null
            ? ServiceResult.Fail(ErrorCodes.NotFound, "ولي الأمر غير موجود")
            : await ResetAsync(userId.Value, newPassword, actorId, "Parent.ResetPassword", parentId, ct);
    }

    // Only ever reached through a Student/Parent row, so the teacher's own account can't be reset here.
    private async Task<ServiceResult> ResetAsync(Guid userId, string newPassword, Guid actorId, string action, Guid entityId, CancellationToken ct)
    {
        var user = await _users.FindByIdAsync(userId.ToString());
        if (user is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الحساب غير موجود");

        var token = await _users.GeneratePasswordResetTokenAsync(user);
        var res = await _users.ResetPasswordAsync(user, token, newPassword);
        if (!res.Succeeded)
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, string.Join(" | ", res.Errors.Select(e => e.Description)));

        // Unlock the account and end every existing session.
        await _users.SetLockoutEndDateAsync(user, null);
        await _users.ResetAccessFailedCountAsync(user);
        var active = await _db.RefreshTokens.Where(t => t.UserId == userId && t.RevokedAt == null).ToListAsync(ct);
        foreach (var t in active) t.RevokedAt = DateTimeOffset.UtcNow;

        _db.AuditLogs.Add(new AuditLog
        {
            ActorUserId = actorId, Action = action, EntityType = action.Split('.')[0], EntityId = entityId.ToString(), Details = ""
        });
        await _db.SaveChangesAsync(ct);

        if (!string.IsNullOrWhiteSpace(user.Email))
        {
            var (subject, html) = EmailTemplates.PasswordChanged(_app, user.Email!);
            await _email.SendAsync(user.Email!, subject, html, ct);
        }
        return ServiceResult.Ok();
    }
}

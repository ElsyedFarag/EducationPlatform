using EducationPlatform.Application.Common;
using EducationPlatform.Application.Email;
using EducationPlatform.Infrastructure.Email;
using Microsoft.Extensions.Options;
using EducationPlatform.Application.Registrations;
using EducationPlatform.Domain.Constants;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Identity;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Auth;

public class RegistrationService : IRegistrationService
{
    private static readonly Dictionary<AccountStatus, AccountStatus[]> Allowed = new()
    {
        [AccountStatus.Pending]   = new[] { AccountStatus.Approved, AccountStatus.Rejected },
        [AccountStatus.Rejected]  = new[] { AccountStatus.Approved },
        [AccountStatus.Approved]  = new[] { AccountStatus.Suspended },
        [AccountStatus.Suspended] = new[] { AccountStatus.Approved }
    };

    private readonly AppDbContext _db;
    private readonly UserManager<ApplicationUser> _users;
    private readonly IEmailSender _email;
    private readonly AppSettings _app;

    public RegistrationService(AppDbContext db, UserManager<ApplicationUser> users, IEmailSender email, IOptions<AppSettings> app)
    {
        _db = db; _users = users; _email = email; _app = app.Value;
    }

    public async Task<IReadOnlyList<RegistrationDto>> ListAsync(AccountStatus? status, CancellationToken ct = default)
    {
        var query = _db.Students.AsNoTracking()
            .Join(_db.Users, s => s.UserId, u => u.Id, (s, u) => new { s, u });

        if (status.HasValue)
        {
            var st = status.Value;
            query = query.Where(x => x.u.Status == st);
        }

        return await query
            .OrderByDescending(x => x.u.CreatedAt)
            .Select(x => new RegistrationDto(
                x.u.Id, x.s.Id, x.s.FullName, x.u.Email ?? "", x.s.PhoneNumber,
                x.u.Status, x.u.CreatedAt, x.u.RejectionReason))
            .ToListAsync(ct);
    }

    public Task<ServiceResult> ApproveAsync(Guid userId, Guid actorId, CancellationToken ct = default) =>
        ChangeAsync(userId, actorId, AccountStatus.Approved, null, "Registration.Approve", ct);

    public Task<ServiceResult> RejectAsync(Guid userId, Guid actorId, string? reason, CancellationToken ct = default) =>
        ChangeAsync(userId, actorId, AccountStatus.Rejected, reason, "Registration.Reject", ct);

    public Task<ServiceResult> SuspendAsync(Guid userId, Guid actorId, CancellationToken ct = default) =>
        ChangeAsync(userId, actorId, AccountStatus.Suspended, null, "Account.Suspend", ct);

    public Task<ServiceResult> ReactivateAsync(Guid userId, Guid actorId, CancellationToken ct = default) =>
        ChangeAsync(userId, actorId, AccountStatus.Approved, null, "Account.Reactivate", ct);

    private async Task<ServiceResult> ChangeAsync(Guid userId, Guid actorId, AccountStatus target,
        string? reason, string action, CancellationToken ct)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return ServiceResult.Fail(ErrorCodes.NotFound, "المستخدم غير موجود");

        if (await _users.IsInRoleAsync(user, Roles.Teacher))
            return ServiceResult.Fail(ErrorCodes.Forbidden, "لا يمكن تغيير حالة حساب المدرس");

        if (!Allowed.TryGetValue(user.Status, out var next) || !next.Contains(target))
            return ServiceResult.Fail(ErrorCodes.InvalidTransition,
                $"لا يمكن الانتقال من {user.Status} إلى {target}");

        var old = user.Status;
        user.Status = target;
        user.StatusChangedAt = DateTimeOffset.UtcNow;
        user.RejectionReason = target == AccountStatus.Rejected ? reason?.Trim() : null;

        if (target is AccountStatus.Suspended or AccountStatus.Rejected)
        {
            var tokens = await _db.RefreshTokens
                .Where(t => t.UserId == userId && t.RevokedAt == null).ToListAsync(ct);
            foreach (var t in tokens) t.RevokedAt = DateTimeOffset.UtcNow;
        }

        _db.AuditLogs.Add(new AuditLog
        {
            ActorUserId = actorId,
            Action = action,
            EntityType = "User",
            EntityId = userId.ToString(),
            Details = $"{old} -> {target}" + (string.IsNullOrWhiteSpace(reason) ? "" : $" | {reason.Trim()}")
        });

        await _db.SaveChangesAsync(ct);

        // Only the first decision on a registration is e-mailed (not suspend / reactivate).
        if (old == AccountStatus.Pending && !string.IsNullOrWhiteSpace(user.Email))
        {
            var name = await _db.Students.AsNoTracking().Where(s => s.UserId == userId).Select(s => s.FullName).FirstOrDefaultAsync(ct) ?? user.Email!;
            var (subject, html) = target == AccountStatus.Approved
                ? EmailTemplates.AccountApproved(_app, name, $"{_app.BaseUrl.TrimEnd('/')}/login")
                : EmailTemplates.AccountRejected(_app, name, user.RejectionReason);
            await _email.SendAsync(user.Email!, subject, html, ct);
        }
        return ServiceResult.Ok();
    }
}

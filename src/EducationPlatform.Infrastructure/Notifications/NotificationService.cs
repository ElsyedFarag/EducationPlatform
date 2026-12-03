using EducationPlatform.Application.Common;
using EducationPlatform.Application.Notifications;
using EducationPlatform.Domain.Constants;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace EducationPlatform.Infrastructure.Notifications;

public class NotificationService : INotificationService, INotifier
{
    private const int MaxTake = 100;

    private readonly AppDbContext _db;
    private readonly TimeProvider _clock;
    private readonly ILogger<NotificationService> _log;
    private readonly IPushSender _push;
    private readonly List<PushMessage> _pending = new();

    public NotificationService(AppDbContext db, TimeProvider clock, ILogger<NotificationService> log, IPushSender push)
    {
        _db = db; _clock = clock; _log = log; _push = push;
    }

    // ---------------- read side ----------------

    public async Task<IReadOnlyList<NotificationDto>> ListAsync(Guid userId, bool unreadOnly, int take, CancellationToken ct = default)
    {
        take = Math.Clamp(take, 1, MaxTake);
        var q = _db.Set<Notification>().AsNoTracking().Where(n => n.UserId == userId);
        if (unreadOnly) q = q.Where(n => !n.IsRead);
        return await q.OrderByDescending(n => n.CreatedAt).Take(take)
            .Select(n => new NotificationDto(n.Id, n.Type, n.Title, n.Body, n.LinkPath, n.IsRead, n.CreatedAt))
            .ToListAsync(ct);
    }

    public Task<int> UnreadCountAsync(Guid userId, CancellationToken ct = default) =>
        _db.Set<Notification>().AsNoTracking().CountAsync(n => n.UserId == userId && !n.IsRead, ct);

    public async Task<ServiceResult> MarkReadAsync(Guid userId, Guid id, CancellationToken ct = default)
    {
        var n = await _db.Set<Notification>().FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId, ct);
        if (n is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الإشعار غير موجود");
        if (!n.IsRead)
        {
            n.IsRead = true;
            n.ReadAt = _clock.GetUtcNow();
            await _db.SaveChangesAsync(ct);
        }
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> MarkAllReadAsync(Guid userId, CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow();
        await _db.Set<Notification>().Where(n => n.UserId == userId && !n.IsRead)
            .ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true).SetProperty(n => n.ReadAt, (DateTimeOffset?)now), ct);
        return ServiceResult.Ok();
    }

    // ---------------- write side (best effort) ----------------

    public async Task NotifyTeacherAsync(NotificationType type, string title, string? body, string? link, CancellationToken ct = default)
    {
        try
        {
            var teacherIds = await (from ur in _db.Set<IdentityUserRole<Guid>>().AsNoTracking()
                                    join r in _db.Roles.AsNoTracking() on ur.RoleId equals r.Id
                                    where r.Name == Roles.Teacher
                                    select ur.UserId).ToListAsync(ct);
            foreach (var id in teacherIds) Add(id, type, title, body, link);
            await _db.SaveChangesAsync(ct);
            FlushPush();
        }
        catch (Exception ex) { Swallow(ex); }
    }

    public async Task NotifyStudentsAsync(IReadOnlyCollection<Guid> studentIds, NotificationType type, string title,
        string? body, string? studentLink, bool includeParents = true, CancellationToken ct = default)
    {
        if (studentIds.Count == 0) return;
        try
        {
            var ids = studentIds.Distinct().ToList();
            var students = await _db.Set<Student>().AsNoTracking().Where(s => ids.Contains(s.Id))
                .Select(s => new { s.Id, s.UserId, s.FullName }).ToListAsync(ct);

            foreach (var s in students) Add(s.UserId, type, title, body, studentLink);

            if (includeParents)
            {
                var links = await _db.Set<ParentStudent>().AsNoTracking().Where(l => ids.Contains(l.StudentId))
                    .Select(l => new { l.StudentId, l.Parent.UserId }).ToListAsync(ct);
                var names = students.ToDictionary(s => s.Id, s => s.FullName);
                foreach (var l in links)
                {
                    var child = names.TryGetValue(l.StudentId, out var n) ? n : "";
                    Add(l.UserId, type, Trim($"{child}: {title}", 200)!, body, $"/parent/children/{l.StudentId}");
                }
            }
            await _db.SaveChangesAsync(ct);
            FlushPush();
        }
        catch (Exception ex) { Swallow(ex); }
    }

    public async Task NotifyAudienceAsync(Guid? groupId, Guid? courseId, NotificationType type, string title,
        string? body, string? studentLink, CancellationToken ct = default)
    {
        try
        {
            List<Guid> ids;
            if (groupId is not null)
                ids = await _db.Set<GroupStudent>().AsNoTracking().Where(g => g.GroupId == groupId).Select(g => g.StudentId).ToListAsync(ct);
            else if (courseId is not null)
                ids = await _db.Set<Enrollment>().AsNoTracking().Where(e => e.CourseId == courseId).Select(e => e.StudentId).ToListAsync(ct);
            else return;
            await NotifyStudentsAsync(ids, type, title, body, studentLink, true, ct);
        }
        catch (Exception ex) { Swallow(ex); }
    }

    private void Add(Guid userId, NotificationType type, string title, string? body, string? link)
    {
        var n = new Notification
        {
            UserId = userId, Type = type,
            Title = Trim(title, 200)!, Body = Trim(body, 500), LinkPath = Trim(link, 300)
        };
        _db.Set<Notification>().Add(n);
        _pending.Add(new PushMessage(userId, n.Title, n.Body, n.LinkPath));
    }

    /// Called only after the notifications were saved, so nobody is pushed something that was not stored.
    private void FlushPush()
    {
        if (_pending.Count == 0) return;
        var batch = _pending.ToList();
        _pending.Clear();
        _push.Queue(batch);
    }

    private static string? Trim(string? s, int max) =>
        string.IsNullOrWhiteSpace(s) ? null : (s.Length <= max ? s : s[..(max - 1)] + "…");

    private void Swallow(Exception ex)
    {
        _log.LogWarning(ex, "Failed to create notifications");
        _pending.Clear();
        // Drop anything half-added so a later SaveChanges on this scoped context doesn't retry it.
        foreach (var e in _db.ChangeTracker.Entries<Notification>().Where(e => e.State == EntityState.Added).ToList())
            e.State = EntityState.Detached;
    }
}

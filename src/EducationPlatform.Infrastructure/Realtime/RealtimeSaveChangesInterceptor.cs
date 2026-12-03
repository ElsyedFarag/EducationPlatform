using System.Runtime.CompilerServices;
using EducationPlatform.Application.Realtime;
using EducationPlatform.Domain.Constants;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging;

namespace EducationPlatform.Infrastructure.Realtime;

/// Watches what each SaveChanges wrote and tells connected browsers which screens are now out of date.
/// Doing it here (instead of in every service) means any feature that writes data is live automatically.
public sealed class RealtimeSaveChangesInterceptor : SaveChangesInterceptor
{
    private static readonly string[] Everyone = { Roles.Teacher, Roles.Student, Roles.Parent };
    private static readonly string[] TeacherOnly = { Roles.Teacher };

    // entity type name -> (roles that should refresh, topics)
    private static readonly Dictionary<string, (string[] Roles, string[] Topics)> Map = new()
    {
        [nameof(ApplicationUser)] = (TeacherOnly, new[] { "registrations", "students", "dashboard" }),
        [nameof(Student)] = (TeacherOnly, new[] { "students", "dashboard" }),
        [nameof(Parent)] = (TeacherOnly, new[] { "parents" }),
        [nameof(ParentStudent)] = (Everyone, new[] { "parents", "classes" }),
        [nameof(Assignment)] = (Everyone, new[] { "assignments" }),
        [nameof(AssignmentAttachment)] = (Everyone, new[] { "assignments" }),
        [nameof(Submission)] = (Everyone, new[] { "assignments", "dashboard" }),
        [nameof(SubmissionFile)] = (Everyone, new[] { "assignments" }),
        [nameof(Course)] = (Everyone, new[] { "courses" }),
        [nameof(CourseModule)] = (Everyone, new[] { "courses" }),
        [nameof(Lesson)] = (Everyone, new[] { "courses" }),
        [nameof(LessonAttachment)] = (Everyone, new[] { "courses" }),
        [nameof(Enrollment)] = (Everyone, new[] { "courses", "students" }),
        [nameof(LessonProgress)] = (TeacherOnly, new[] { "students" }),
        [nameof(LiveClass)] = (Everyone, new[] { "classes", "dashboard" }),
        [nameof(LiveClassStudent)] = (Everyone, new[] { "classes" }),
        [nameof(Attendance)] = (Everyone, new[] { "classes", "dashboard" }),
        [nameof(GroupSlot)] = (Everyone, new[] { "groups", "classes" }),
        [nameof(Group)] = (Everyone, new[] { "groups", "classes" }),
        [nameof(GroupStudent)] = (Everyone, new[] { "groups", "classes", "students" }),
        [nameof(Payment)] = (Everyone, new[] { "payments", "dashboard" }),
        [nameof(PlatformSettings)] = (Everyone, new[] { "site" }),
    };

    private readonly IRealtimeNotifier _notifier;
    private readonly ILogger<RealtimeSaveChangesInterceptor> _log;
    private readonly ConditionalWeakTable<DbContext, List<RealtimePush>> _pending = new();

    public RealtimeSaveChangesInterceptor(IRealtimeNotifier notifier, ILogger<RealtimeSaveChangesInterceptor> log)
    {
        _notifier = notifier; _log = log;
    }

    public override InterceptionResult<int> SavingChanges(DbContextEventData e, InterceptionResult<int> result)
    {
        Collect(e.Context);
        return result;
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData e, InterceptionResult<int> result, CancellationToken ct = default)
    {
        Collect(e.Context);
        return ValueTask.FromResult(result);
    }

    public override int SavedChanges(SaveChangesCompletedEventData e, int result)
    {
        _ = FlushAsync(e.Context);
        return result;
    }

    public override async ValueTask<int> SavedChangesAsync(SaveChangesCompletedEventData e, int result, CancellationToken ct = default)
    {
        await FlushAsync(e.Context);
        return result;
    }

    public override void SaveChangesFailed(DbContextErrorEventData e) => Drop(e.Context);

    public override Task SaveChangesFailedAsync(DbContextErrorEventData e, CancellationToken ct = default)
    {
        Drop(e.Context);
        return Task.CompletedTask;
    }

    private void Drop(DbContext? ctx)
    {
        if (ctx is not null) _pending.Remove(ctx);
    }

    private void Collect(DbContext? ctx)
    {
        if (ctx is null) return;
        var topicsByUser = new Dictionary<Guid, HashSet<string>>();
        var toastByUser = new Dictionary<Guid, RealtimeToast>();
        var topicsByRole = new Dictionary<string, HashSet<string>>();
        RealtimeToast? chatToast = null;

        static void Add<TKey>(Dictionary<TKey, HashSet<string>> d, TKey k, IEnumerable<string> topics) where TKey : notnull
        {
            if (!d.TryGetValue(k, out var set)) d[k] = set = new HashSet<string>();
            foreach (var t in topics) set.Add(t);
        }

        foreach (var entry in ctx.ChangeTracker.Entries())
        {
            if (entry.State is not (EntityState.Added or EntityState.Modified or EntityState.Deleted)) continue;

            switch (entry.Entity)
            {
                case Notification n when entry.State == EntityState.Added:
                    Add(topicsByUser, n.UserId, new[] { "notifications" });
                    toastByUser[n.UserId] = new RealtimeToast(n.Title, n.LinkPath);
                    break;
                case Notification n: // read / deleted: only that user's own bell changes
                    Add(topicsByUser, n.UserId, new[] { "notifications" });
                    break;
                case ChatMessage m when entry.State == EntityState.Added:
                    chatToast = new RealtimeToast("رسالة جديدة", null);
                    if (m.SenderUserId == m.ThreadUserId) Add(topicsByRole, Roles.Teacher, new[] { "chat" });
                    else
                    {
                        Add(topicsByUser, m.ThreadUserId, new[] { "chat" });
                        toastByUser.TryAdd(m.ThreadUserId, chatToast);
                    }
                    break;
                case ChatMessage m: // marked read: the sender's ticks and the unread badge change
                    if (m.SenderUserId == m.ThreadUserId) Add(topicsByUser, m.ThreadUserId, new[] { "chat" });
                    else Add(topicsByRole, Roles.Teacher, new[] { "chat" });
                    break;
                default:
                    var name = entry.Entity.GetType().Name;
                    if (Map.TryGetValue(name, out var rule))
                        foreach (var role in rule.Roles) Add(topicsByRole, role, rule.Topics);
                    else if (name.StartsWith("Quiz", StringComparison.Ordinal) || name.StartsWith("Question", StringComparison.Ordinal))
                        foreach (var role in Everyone) Add(topicsByRole, role, new[] { "quizzes", "dashboard" });
                    break;
            }
        }

        var pushes = new List<RealtimePush>();
        foreach (var (uid, topics) in topicsByUser)
            pushes.Add(new RealtimePush(uid, null, topics.ToArray(), toastByUser.GetValueOrDefault(uid)));
        foreach (var (role, topics) in topicsByRole)
        {
            // Only the teacher gets a toast for a role-wide chat push (a student message), never other roles.
            var toast = role == Roles.Teacher && topics.Contains("chat") && chatToast is not null ? chatToast : null;
            pushes.Add(new RealtimePush(null, role, topics.ToArray(), toast));
        }

        if (pushes.Count > 0) _pending.AddOrUpdate(ctx, pushes);
    }

    private async Task FlushAsync(DbContext? ctx)
    {
        if (ctx is null || !_pending.TryGetValue(ctx, out var pushes)) return;
        _pending.Remove(ctx);
        try
        {
            await _notifier.PushAsync(pushes);
        }
        catch (Exception ex)
        {
            // A broken socket must never fail a save that already succeeded.
            _log.LogWarning(ex, "Realtime push failed");
        }
    }
}

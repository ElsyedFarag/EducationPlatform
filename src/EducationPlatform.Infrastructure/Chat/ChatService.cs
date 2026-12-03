using EducationPlatform.Application.Chat;
using EducationPlatform.Application.Common;
using EducationPlatform.Domain.Constants;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Chat;

public class ChatService : IChatService
{
    private const int PageSize = 100;
    private readonly AppDbContext _db;
    private readonly TimeProvider _clock;

    public ChatService(AppDbContext db, TimeProvider clock) { _db = db; _clock = clock; }

    private IQueryable<ChatMessage> Messages => _db.Set<ChatMessage>();

    // The teacher is "the other side" of every thread: a message is the teacher's when its sender is not the thread owner.
    private static ChatMessageDto ToDto(ChatMessage m, bool viewerIsTeacher) =>
        new(m.Id, viewerIsTeacher ? m.SenderUserId != m.ThreadUserId : m.SenderUserId == m.ThreadUserId, m.Body, m.CreatedAt, m.ReadAt != null);

    private async Task<IReadOnlyList<ChatMessageDto>> LoadAsync(Guid threadUserId, bool viewerIsTeacher, CancellationToken ct)
    {
        var rows = await Messages.AsNoTracking().Where(m => m.ThreadUserId == threadUserId)
            .OrderByDescending(m => m.CreatedAt).Take(PageSize).ToListAsync(ct);
        rows.Reverse();
        return rows.Select(m => ToDto(m, viewerIsTeacher)).ToList();
    }

    private static string? Clean(string? body)
    {
        var t = body?.Trim();
        return string.IsNullOrEmpty(t) || t.Length > 2000 ? null : t;
    }

    // ---------- student / parent ----------

    public Task<IReadOnlyList<ChatMessageDto>> MyMessagesAsync(Guid userId, CancellationToken ct = default) =>
        LoadAsync(userId, false, ct);

    public async Task<ServiceResult<ChatMessageDto>> SendFromUserAsync(Guid userId, string body, CancellationToken ct = default)
    {
        var text = Clean(body);
        if (text is null) return ServiceResult<ChatMessageDto>.Fail(ErrorCodes.ValidationFailed, "اكتب رسالة لا تزيد عن 2000 حرف");
        var m = new ChatMessage { ThreadUserId = userId, SenderUserId = userId, Body = text, CreatedAt = _clock.GetUtcNow() };
        _db.Add(m);
        await _db.SaveChangesAsync(ct);
        return ServiceResult<ChatMessageDto>.Ok(ToDto(m, false));
    }

    public async Task MarkMineReadAsync(Guid userId, CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow();
        // Only the teacher's messages (sender != thread owner) become read when the owner opens the thread.
        await Messages.Where(m => m.ThreadUserId == userId && m.SenderUserId != userId && m.ReadAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(m => m.ReadAt, (DateTimeOffset?)now), ct);
    }

    public Task<int> MyUnreadAsync(Guid userId, CancellationToken ct = default) =>
        Messages.CountAsync(m => m.ThreadUserId == userId && m.SenderUserId != userId && m.ReadAt == null, ct);

    // ---------- teacher ----------

    public async Task<IReadOnlyList<ChatThreadDto>> ThreadsAsync(string? search, CancellationToken ct = default)
    {
        // One row per thread: last activity and unread count come from the messages table.
        var stats = await Messages.AsNoTracking().GroupBy(m => m.ThreadUserId)
            .Select(g => new
            {
                UserId = g.Key,
                LastAt = g.Max(m => m.CreatedAt),
                Unread = g.Count(m => m.SenderUserId == m.ThreadUserId && m.ReadAt == null)
            })
            .OrderByDescending(x => x.LastAt).Take(200).ToListAsync(ct);
        if (stats.Count == 0) return Array.Empty<ChatThreadDto>();

        var ids = stats.Select(s => s.UserId).ToList();
        var students = await _db.Students.AsNoTracking().Where(s => ids.Contains(s.UserId))
            .Select(s => new { s.UserId, s.FullName }).ToDictionaryAsync(x => x.UserId, x => x.FullName, ct);
        var parents = await _db.Set<Parent>().AsNoTracking().Where(p => ids.Contains(p.UserId))
            .Select(p => new { p.UserId, p.FullName }).ToDictionaryAsync(x => x.UserId, x => x.FullName, ct);

        // Last message text per thread: one small extra query instead of a correlated subquery per row.
        var lastAts = stats.Select(s => s.LastAt).ToList();
        var lasts = await Messages.AsNoTracking().Where(m => ids.Contains(m.ThreadUserId) && lastAts.Contains(m.CreatedAt))
            .Select(m => new { m.ThreadUserId, m.CreatedAt, m.Body }).ToListAsync(ct);

        var list = stats.Select(s =>
        {
            var isStudent = students.TryGetValue(s.UserId, out var sn);
            var name = isStudent ? sn! : parents.TryGetValue(s.UserId, out var pn) ? pn : "مستخدم";
            var last = lasts.FirstOrDefault(l => l.ThreadUserId == s.UserId && l.CreatedAt == s.LastAt)?.Body;
            if (last is { Length: > 80 }) last = last[..80] + "…";
            return new ChatThreadDto(s.UserId, name, isStudent ? Roles.Student : Roles.Parent, last, s.LastAt, s.Unread);
        });
        if (!string.IsNullOrWhiteSpace(search))
        {
            var t = search.Trim();
            list = list.Where(x => x.Name.Contains(t, StringComparison.OrdinalIgnoreCase));
        }
        return list.ToList();
    }

    private async Task<bool> IsChatUserAsync(Guid userId, CancellationToken ct) =>
        await _db.Students.AnyAsync(s => s.UserId == userId, ct) || await _db.Set<Parent>().AnyAsync(p => p.UserId == userId, ct);

    public async Task<ServiceResult<IReadOnlyList<ChatMessageDto>>> ThreadMessagesAsync(Guid threadUserId, CancellationToken ct = default) =>
        await IsChatUserAsync(threadUserId, ct)
            ? ServiceResult<IReadOnlyList<ChatMessageDto>>.Ok(await LoadAsync(threadUserId, true, ct))
            : ServiceResult<IReadOnlyList<ChatMessageDto>>.Fail(ErrorCodes.NotFound, "المحادثة غير موجودة");

    public async Task<ServiceResult<ChatMessageDto>> SendFromTeacherAsync(Guid teacherId, Guid threadUserId, string body, CancellationToken ct = default)
    {
        var text = Clean(body);
        if (text is null) return ServiceResult<ChatMessageDto>.Fail(ErrorCodes.ValidationFailed, "اكتب رسالة لا تزيد عن 2000 حرف");
        if (!await IsChatUserAsync(threadUserId, ct)) return ServiceResult<ChatMessageDto>.Fail(ErrorCodes.NotFound, "المحادثة غير موجودة");
        var m = new ChatMessage { ThreadUserId = threadUserId, SenderUserId = teacherId, Body = text, CreatedAt = _clock.GetUtcNow() };
        _db.Add(m);
        await _db.SaveChangesAsync(ct);
        return ServiceResult<ChatMessageDto>.Ok(ToDto(m, true));
    }

    public async Task MarkThreadReadAsync(Guid threadUserId, CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow();
        await Messages.Where(m => m.ThreadUserId == threadUserId && m.SenderUserId == threadUserId && m.ReadAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(m => m.ReadAt, (DateTimeOffset?)now), ct);
    }

    public Task<int> TeacherUnreadAsync(CancellationToken ct = default) =>
        Messages.CountAsync(m => m.SenderUserId == m.ThreadUserId && m.ReadAt == null, ct);
}

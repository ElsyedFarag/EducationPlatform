using EducationPlatform.Application.Common;
using EducationPlatform.Application.Notifications;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Identity;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace EducationPlatform.Infrastructure.Notifications;

public class BroadcastService : IBroadcastService
{
    private const int MaxTargets = 50;

    private readonly AppDbContext _db;
    private readonly INotifier _notify;
    private readonly ILogger<BroadcastService> _log;

    public BroadcastService(AppDbContext db, INotifier notify, ILogger<BroadcastService> log)
    {
        _db = db; _notify = notify; _log = log;
    }

    public async Task<ServiceResult<BroadcastPreviewDto>> PreviewAsync(BroadcastRequest req, CancellationToken ct = default)
    {
        var (ids, error) = await ResolveAsync(req, ct);
        if (error is not null) return ServiceResult<BroadcastPreviewDto>.Fail(ErrorCodes.ValidationFailed, error);
        var parents = req.IncludeParents ? await CountParentsAsync(ids, ct) : 0;
        return ServiceResult<BroadcastPreviewDto>.Ok(new BroadcastPreviewDto(ids.Count, parents));
    }

    public async Task<ServiceResult<BroadcastResultDto>> SendAsync(BroadcastRequest req, CancellationToken ct = default)
    {
        var title = (req.Title ?? "").Trim();
        var body = string.IsNullOrWhiteSpace(req.Body) ? null : req.Body.Trim();
        if (title.Length == 0) return ServiceResult<BroadcastResultDto>.Fail(ErrorCodes.ValidationFailed, "اكتب عنوان الرسالة");
        if (title.Length > 100) return ServiceResult<BroadcastResultDto>.Fail(ErrorCodes.ValidationFailed, "العنوان طويل (الحد 100 حرف)");
        if (body is { Length: > 500 }) return ServiceResult<BroadcastResultDto>.Fail(ErrorCodes.ValidationFailed, "نص الرسالة طويل (الحد 500 حرف)");

        var (ids, error) = await ResolveAsync(req, ct);
        if (error is not null) return ServiceResult<BroadcastResultDto>.Fail(ErrorCodes.ValidationFailed, error);

        var parents = req.IncludeParents ? await CountParentsAsync(ids, ct) : 0;
        await _notify.NotifyStudentsAsync(ids, NotificationType.Announcement, title, body, null, req.IncludeParents, ct);
        _log.LogInformation("Broadcast sent: target={Target} students={Students} parents={Parents}", req.Target, ids.Count, parents);
        return ServiceResult<BroadcastResultDto>.Ok(new BroadcastResultDto(ids.Count, parents));
    }

    /// Student ids of the chosen audience. Only approved accounts are included (pending, rejected and suspended are skipped).
    private async Task<(List<Guid> Ids, string? Error)> ResolveAsync(BroadcastRequest req, CancellationToken ct)
    {
        var targets = (req.TargetIds ?? new()).Distinct().ToList();
        if (targets.Count > MaxTargets) return (new(), "عدد الاختيارات كبير");

        IQueryable<Guid> students;
        switch ((req.Target ?? "").ToLowerInvariant())
        {
            case "all":
                students = _db.Set<Student>().AsNoTracking().Select(s => s.Id);
                break;
            case "groups":
                if (targets.Count == 0) return (new(), "اختر مجموعة واحدة على الأقل");
                students = _db.Set<GroupStudent>().AsNoTracking().Where(g => targets.Contains(g.GroupId)).Select(g => g.StudentId);
                break;
            case "courses":
                if (targets.Count == 0) return (new(), "اختر كورساً واحداً على الأقل");
                students = _db.Set<Enrollment>().AsNoTracking().Where(e => targets.Contains(e.CourseId)).Select(e => e.StudentId);
                break;
            case "grade":
                if (targets.Count == 0) return (new(), "اختر الصف");
                students = _db.Set<Student>().AsNoTracking().Where(s => s.GradeId != null && targets.Contains(s.GradeId.Value)).Select(s => s.Id);
                break;
            default:
                return (new(), "نوع الجمهور غير معروف");
        }

        var ids = await (from s in _db.Set<Student>().AsNoTracking()
                         join u in _db.Set<ApplicationUser>().AsNoTracking() on s.UserId equals u.Id
                         where u.Status == AccountStatus.Approved && students.Contains(s.Id)
                         select s.Id).Distinct().ToListAsync(ct);
        if (ids.Count == 0) return (new(), "لا يوجد طلاب في هذا الاختيار");
        return (ids, null);
    }

    private Task<int> CountParentsAsync(List<Guid> studentIds, CancellationToken ct) =>
        _db.Set<ParentStudent>().AsNoTracking().Where(l => studentIds.Contains(l.StudentId)).Select(l => l.ParentId).Distinct().CountAsync(ct);
}

using System.Globalization;
using EducationPlatform.Application.Common;
using EducationPlatform.Application.Honor;
using EducationPlatform.Application.Notifications;
using EducationPlatform.Application.Storage;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Identity;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Honor;

public class HonorService : IHonorService
{
    private const int TopN = 8;

    private readonly AppDbContext _db;
    private readonly INotifier _notify;
    private readonly IFileStorage _files;
    private readonly TimeProvider _clock;

    public HonorService(AppDbContext db, INotifier notify, IFileStorage files, TimeProvider clock)
    {
        _db = db; _notify = notify; _files = files; _clock = clock;
    }

    private static readonly TimeSpan SaudiOffset = TimeSpan.FromHours(3);
    private DateOnly Today() => DateOnly.FromDateTime(_clock.GetUtcNow().ToOffset(SaudiOffset).DateTime);

    // ---------------- teacher ----------------

    public async Task<IReadOnlyList<HonorAwardDto>> ListAsync(CancellationToken ct = default) =>
        await (from a in _db.Set<HonorAward>().AsNoTracking()
               join s in _db.Set<Student>().AsNoTracking() on a.StudentId equals s.Id
               orderby a.AwardedOn descending, a.CreatedAt descending
               select new HonorAwardDto(a.Id, s.Id, s.FullName, s.Grade != null ? s.Grade.Name : null, a.Category, a.Title,
                   a.AwardedOn, a.IsPublished, a.ShowPhoto, s.ShowcaseConsent))
            .Take(300).ToListAsync(ct);

    public async Task<IReadOnlyList<HonorSuggestionDto>> SuggestAsync(int days, CancellationToken ct = default)
    {
        days = Math.Clamp(days, 7, 365);
        var now = _clock.GetUtcNow();
        var windowStart = now.AddDays(-days);
        var prevFrom = now.AddDays(-2 * days);

        // Approved students only.
        var students = await (from s in _db.Set<Student>().AsNoTracking()
                              join u in _db.Set<ApplicationUser>().AsNoTracking() on s.UserId equals u.Id
                              where u.Status == AccountStatus.Approved
                              select new { s.Id, s.FullName, Grade = s.Grade != null ? s.Grade.Name : null, s.ShowcaseConsent })
            .ToDictionaryAsync(x => x.Id, ct);

        // Every graded result as a percentage, for this period and the one before it.
        var quizzes = await _db.Set<QuizAttempt>().AsNoTracking()
            .Where(x => x.SubmittedAt != null && x.SubmittedAt >= prevFrom && x.Score != null && x.MaxScore > 0)
            .Select(x => new Result(x.StudentId, x.SubmittedAt!.Value, x.Score!.Value * 100m / x.MaxScore))
            .ToListAsync(ct);
        var tasks = await _db.Set<Submission>().AsNoTracking()
            .Where(x => x.SubmittedAt >= prevFrom && x.Score != null && x.Assignment.MaxScore > 0)
            .Select(x => new Result(x.StudentId, x.SubmittedAt, x.Score!.Value * 100m / x.Assignment.MaxScore))
            .ToListAsync(ct);
        var results = quizzes.Concat(tasks).Where(r => students.ContainsKey(r.StudentId)).ToList();

        var current = results.Where(r => r.When >= windowStart).GroupBy(r => r.StudentId).ToDictionary(g => g.Key, g => g.ToList());
        var previous = results.Where(r => r.When < windowStart).GroupBy(r => r.StudentId).ToDictionary(g => g.Key, g => g.ToList());

        var list = new List<HonorSuggestionDto>();
        HonorSuggestionDto Make(Guid id, HonorCategory cat, decimal value, string detail) =>
            new(id, students[id].FullName, students[id].Grade, cat, value, detail, students[id].ShowcaseConsent);
        static string N(decimal v) => Math.Round(v).ToString("0", CultureInfo.InvariantCulture);

        // 1) Highest average (at least two graded results).
        foreach (var (id, rs) in current.Where(p => p.Value.Count >= 2).Select(p => (p.Key, p.Value))
                     .OrderByDescending(p => p.Value.Average(r => r.Pct)).Take(TopN))
        {
            var avg = rs.Average(r => r.Pct);
            list.Add(Make(id, HonorCategory.TopScore, avg, $"متوسط {N(avg)}% في {rs.Count} تقييمات"));
        }

        // 2) Biggest improvement over the previous period (at least two results in each, and a real gain).
        var improved = current.Where(p => p.Value.Count >= 2 && previous.TryGetValue(p.Key, out var pr) && pr.Count >= 2)
            .Select(p => (Id: p.Key, Now: p.Value.Average(r => r.Pct), Before: previous[p.Key].Average(r => r.Pct)))
            .Where(x => x.Now - x.Before >= 5)
            .OrderByDescending(x => x.Now - x.Before).Take(TopN);
        foreach (var x in improved)
            list.Add(Make(x.Id, HonorCategory.MostImproved, x.Now - x.Before, $"تحسّن {N(x.Now - x.Before)} نقطة (من {N(x.Before)}% إلى {N(x.Now)}%)"));

        // 3) Best attendance (at least four marked classes, 90% or more present).
        var attendance = await (from a in _db.Set<Attendance>().AsNoTracking()
                                join c in _db.Set<LiveClass>().AsNoTracking() on a.LiveClassId equals c.Id
                                where c.StartsAt >= windowStart && c.StartsAt <= now
                                select new { a.StudentId, a.Status }).ToListAsync(ct);
        var committed = attendance.Where(a => students.ContainsKey(a.StudentId)).GroupBy(a => a.StudentId)
            .Select(g => (Id: g.Key, Total: g.Count(), Came: g.Count(a => a.Status is AttendanceStatus.Present or AttendanceStatus.Late)))
            .Where(x => x.Total >= 4 && x.Came * 10 >= x.Total * 9)
            .OrderByDescending(x => (decimal)x.Came / x.Total).ThenByDescending(x => x.Total).Take(TopN);
        foreach (var x in committed)
            list.Add(Make(x.Id, HonorCategory.Committed, (decimal)x.Came / x.Total * 100m, $"حضر {x.Came} من {x.Total} حصص"));

        return list;
    }

    private sealed record Result(Guid StudentId, DateTimeOffset When, decimal Pct);

    public async Task<ServiceResult<HonorAwardDto>> CreateAsync(HonorAwardRequest req, CancellationToken ct = default)
    {
        var title = (req.Title ?? "").Trim();
        if (title.Length is 0 or > 200) return ServiceResult<HonorAwardDto>.Fail(ErrorCodes.ValidationFailed, "اكتب سبب التكريم (حتى 200 حرف)");
        var student = await _db.Set<Student>().Include(s => s.Grade).FirstOrDefaultAsync(s => s.Id == req.StudentId, ct);
        if (student is null) return ServiceResult<HonorAwardDto>.Fail(ErrorCodes.NotFound, "الطالب غير موجود");
        if (req.IsPublished && !student.ShowcaseConsent)
            return ServiceResult<HonorAwardDto>.Fail(ErrorCodes.ValidationFailed, "لا يمكن نشر التكريم: لا توجد موافقة على ظهور هذا الطالب");

        var award = new HonorAward
        {
            StudentId = student.Id, Category = req.Category, Title = title,
            AwardedOn = req.AwardedOn ?? Today(), IsPublished = req.IsPublished, ShowPhoto = req.ShowPhoto
        };
        _db.Set<HonorAward>().Add(award);
        await _db.SaveChangesAsync(ct);

        await _notify.NotifyStudentsAsync(new[] { student.Id }, NotificationType.HonorAward, $"تم تكريمك: {title}",
            "مبروك! تجد شهادتك في صفحة «تكريماتي».", "/student/honor", true, ct);
        return ServiceResult<HonorAwardDto>.Ok(ToDto(award, student));
    }

    public async Task<ServiceResult<HonorAwardDto>> UpdateAsync(Guid id, HonorAwardRequest req, CancellationToken ct = default)
    {
        var award = await _db.Set<HonorAward>().Include(a => a.Student).ThenInclude(s => s.Grade).FirstOrDefaultAsync(a => a.Id == id, ct);
        if (award is null) return ServiceResult<HonorAwardDto>.Fail(ErrorCodes.NotFound, "التكريم غير موجود");
        var title = (req.Title ?? "").Trim();
        if (title.Length is 0 or > 200) return ServiceResult<HonorAwardDto>.Fail(ErrorCodes.ValidationFailed, "اكتب سبب التكريم (حتى 200 حرف)");
        if (req.IsPublished && !award.Student.ShowcaseConsent)
            return ServiceResult<HonorAwardDto>.Fail(ErrorCodes.ValidationFailed, "لا يمكن نشر التكريم: لا توجد موافقة على ظهور هذا الطالب");

        award.Title = title;
        award.Category = req.Category;
        if (req.AwardedOn is { } d) award.AwardedOn = d;
        award.IsPublished = req.IsPublished;
        award.ShowPhoto = req.ShowPhoto;
        await _db.SaveChangesAsync(ct);
        return ServiceResult<HonorAwardDto>.Ok(ToDto(award, award.Student));
    }

    public async Task<ServiceResult> DeleteAsync(Guid id, CancellationToken ct = default)
    {
        var n = await _db.Set<HonorAward>().Where(a => a.Id == id).ExecuteDeleteAsync(ct);
        return n == 0 ? ServiceResult.Fail(ErrorCodes.NotFound, "التكريم غير موجود") : ServiceResult.Ok();
    }

    public Task<ServiceResult> SetConsentAsync(Guid studentId, bool allow, CancellationToken ct = default) =>
        ApplyConsentAsync(s => s.Id == studentId, allow, ct);

    private static HonorAwardDto ToDto(HonorAward a, Student s) =>
        new(a.Id, s.Id, s.FullName, s.Grade?.Name, a.Category, a.Title, a.AwardedOn, a.IsPublished, a.ShowPhoto, s.ShowcaseConsent);

    /// Turning consent off also takes every award of that student off the public page.
    private async Task<ServiceResult> ApplyConsentAsync(System.Linq.Expressions.Expression<Func<Student, bool>> who, bool allow, CancellationToken ct)
    {
        var student = await _db.Set<Student>().FirstOrDefaultAsync(who, ct);
        if (student is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الطالب غير موجود");
        student.ShowcaseConsent = allow;
        if (!allow)
            await _db.Set<HonorAward>().Where(a => a.StudentId == student.Id && a.IsPublished)
                .ExecuteUpdateAsync(s => s.SetProperty(a => a.IsPublished, false), ct);
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    // ---------------- student / parent ----------------

    public async Task<IReadOnlyList<MyHonorDto>> ListMineAsync(Guid userId, CancellationToken ct = default) =>
        await (from a in _db.Set<HonorAward>().AsNoTracking()
               join s in _db.Set<Student>().AsNoTracking() on a.StudentId equals s.Id
               where s.UserId == userId
               orderby a.AwardedOn descending, a.CreatedAt descending
               select new MyHonorDto(a.Id, s.FullName, a.Category, a.Title, a.AwardedOn)).ToListAsync(ct);

    public async Task<ServiceResult<MyShowcaseDto>> GetOwnConsentAsync(Guid userId, CancellationToken ct = default)
    {
        var c = await _db.Set<Student>().AsNoTracking().Where(s => s.UserId == userId).Select(s => (bool?)s.ShowcaseConsent).FirstOrDefaultAsync(ct);
        return c is null ? ServiceResult<MyShowcaseDto>.Fail(ErrorCodes.NotFound, "حساب الطالب غير موجود") : ServiceResult<MyShowcaseDto>.Ok(new MyShowcaseDto(c.Value));
    }

    public async Task<ServiceResult<MyShowcaseDto>> SetOwnConsentAsync(Guid userId, bool allow, CancellationToken ct = default)
    {
        var r = await ApplyConsentAsync(s => s.UserId == userId, allow, ct);
        return r.Succeeded ? ServiceResult<MyShowcaseDto>.Ok(new MyShowcaseDto(allow)) : ServiceResult<MyShowcaseDto>.Fail(r.ErrorCode!, r.Message);
    }

    public async Task<ServiceResult<MyShowcaseDto>> GetChildConsentAsync(Guid parentUserId, Guid studentId, CancellationToken ct = default)
    {
        var c = await (from l in _db.ParentStudents.AsNoTracking()
                       join s in _db.Set<Student>().AsNoTracking() on l.StudentId equals s.Id
                       where l.StudentId == studentId && l.Parent.UserId == parentUserId
                       select (bool?)s.ShowcaseConsent).FirstOrDefaultAsync(ct);
        return c is null ? ServiceResult<MyShowcaseDto>.Fail(ErrorCodes.NotFound, "الطالب غير موجود أو غير مرتبط بحسابك") : ServiceResult<MyShowcaseDto>.Ok(new MyShowcaseDto(c.Value));
    }

    public async Task<ServiceResult<MyShowcaseDto>> SetChildConsentAsync(Guid parentUserId, Guid studentId, bool allow, CancellationToken ct = default)
    {
        // The student must be linked to this parent; the id from the URL is never trusted on its own.
        var linked = await _db.ParentStudents.AsNoTracking().AnyAsync(l => l.StudentId == studentId && l.Parent.UserId == parentUserId, ct);
        if (!linked) return ServiceResult<MyShowcaseDto>.Fail(ErrorCodes.NotFound, "الطالب غير موجود أو غير مرتبط بحسابك");
        var r = await ApplyConsentAsync(s => s.Id == studentId, allow, ct);
        return r.Succeeded ? ServiceResult<MyShowcaseDto>.Ok(new MyShowcaseDto(allow)) : ServiceResult<MyShowcaseDto>.Fail(r.ErrorCode!, r.Message);
    }

    // ---------------- public ----------------

    private IQueryable<PublicRow> PublicRows() =>
        from a in _db.Set<HonorAward>().AsNoTracking()
        join s in _db.Set<Student>().AsNoTracking() on a.StudentId equals s.Id
        join u in _db.Set<ApplicationUser>().AsNoTracking() on s.UserId equals u.Id
        where a.IsPublished && s.ShowcaseConsent && u.Status == AccountStatus.Approved
        orderby a.AwardedOn descending, a.CreatedAt descending
        select new PublicRow(a.Id, s.FullName, s.Grade != null ? s.Grade.Stage : null, a.Category, a.Title, a.AwardedOn, a.CreatedAt,
            a.ShowPhoto && u.ProfilePhotoStoredName != null, u.ProfilePhotoUpdatedAt);

    private sealed record PublicRow(Guid Id, string FullName, string? Stage, HonorCategory Category, string Title, DateOnly AwardedOn,
        DateTimeOffset CreatedAt, bool HasPhoto, DateTimeOffset? PhotoAt);

    public async Task<IReadOnlyList<PublicHonorDto>> ListPublicAsync(int take, CancellationToken ct = default)
    {
        take = Math.Clamp(take, 1, 300);
        var rows = await PublicRows().Take(take).ToListAsync(ct);
        return rows.Select(r => new PublicHonorDto(r.Id, ShortName(r.FullName), string.IsNullOrWhiteSpace(r.Stage) ? null : r.Stage.Trim(), r.Category, r.Title, r.AwardedOn,
            r.HasPhoto ? $"/api/public/honor/{r.Id}/photo?v={(r.PhotoAt ?? r.CreatedAt).ToUnixTimeSeconds()}" : null)).ToList();
    }

    public async Task<(Stream Content, string ContentType)?> OpenPublicPhotoAsync(Guid awardId, CancellationToken ct = default)
    {
        // Same conditions as the list: published, consent on, photo allowed. Anything else looks like "not found".
        var row = await (from a in _db.Set<HonorAward>().AsNoTracking()
                         join s in _db.Set<Student>().AsNoTracking() on a.StudentId equals s.Id
                         join u in _db.Set<ApplicationUser>().AsNoTracking() on s.UserId equals u.Id
                         where a.Id == awardId && a.IsPublished && a.ShowPhoto && s.ShowcaseConsent && u.Status == AccountStatus.Approved
                         select new { u.ProfilePhotoStoredName, u.ProfilePhotoContentType }).FirstOrDefaultAsync(ct);
        if (row?.ProfilePhotoStoredName is null || row.ProfilePhotoContentType is null) return null;
        return (_files.OpenRead(row.ProfilePhotoStoredName), row.ProfilePhotoContentType);
    }

    /// "محمد فرج الله" becomes "محمد ف." so the public page never shows a full name.
    private static string ShortName(string full)
    {
        var parts = full.Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (parts.Length == 0) return "طالب";
        return parts.Length == 1 ? parts[0] : $"{parts[0]} {parts[1][0]}.";
    }
}

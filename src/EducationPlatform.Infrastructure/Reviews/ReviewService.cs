using EducationPlatform.Application.Common;
using EducationPlatform.Application.Notifications;
using EducationPlatform.Application.Reviews;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Reviews;

public class ReviewService : IReviewService
{
    private readonly AppDbContext _db;
    private readonly INotifier _notify;
    private readonly TimeProvider _clock;

    public ReviewService(AppDbContext db, INotifier notify, TimeProvider clock)
    {
        _db = db; _notify = notify; _clock = clock;
    }

    private static readonly TimeSpan SaudiOffset = TimeSpan.FromHours(3);

    // ---------------- student / parent ----------------

    public async Task<ServiceResult<MyReviewDto?>> GetMineAsync(Guid userId, CancellationToken ct = default)
    {
        if (await AuthorAsync(userId, ct) is null) return ServiceResult<MyReviewDto?>.Fail(ErrorCodes.Forbidden, "التقييم متاح للطلاب وأولياء الأمور فقط");
        var r = await _db.Set<TeacherReview>().AsNoTracking().Where(x => x.UserId == userId)
            .Select(x => new MyReviewDto(x.Rating, x.Comment, x.AllowPublish, x.Status, x.TeacherReply, x.UpdatedAt)).FirstOrDefaultAsync(ct);
        return ServiceResult<MyReviewDto?>.Ok(r);
    }

    public async Task<ServiceResult<MyReviewDto>> SaveMineAsync(Guid userId, MyReviewRequest req, CancellationToken ct = default)
    {
        var author = await AuthorAsync(userId, ct);
        if (author is null) return ServiceResult<MyReviewDto>.Fail(ErrorCodes.Forbidden, "التقييم متاح للطلاب وأولياء الأمور فقط");
        if (req.Rating is < 1 or > 5) return ServiceResult<MyReviewDto>.Fail(ErrorCodes.ValidationFailed, "اختر من 1 إلى 5 نجوم");
        var comment = string.IsNullOrWhiteSpace(req.Comment) ? null : req.Comment.Trim();
        if (comment is { Length: > 600 }) return ServiceResult<MyReviewDto>.Fail(ErrorCodes.ValidationFailed, "التعليق طويل (الحد 600 حرف)");

        var now = _clock.GetUtcNow();
        var r = await _db.Set<TeacherReview>().FirstOrDefaultAsync(x => x.UserId == userId, ct);
        var isNew = r is null;
        if (r is null)
        {
            r = new TeacherReview { UserId = userId };
            _db.Set<TeacherReview>().Add(r);
        }
        r.AuthorRole = author.Value.Role;
        r.DisplayName = author.Value.ShortName;
        r.Rating = req.Rating;
        r.Comment = comment;
        r.AllowPublish = req.AllowPublish;
        r.Status = ReviewStatus.Pending;   // any change goes back to the teacher for approval
        r.UpdatedAt = now;
        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // two quick submits from the same account: the unique index on UserId rejected the second one
            return ServiceResult<MyReviewDto>.Fail(ErrorCodes.ValidationFailed, "تم حفظ تقييمك للتو، حدّث الصفحة");
        }

        await _notify.NotifyTeacherAsync(NotificationType.ReviewSubmitted, isNew ? "تقييم جديد" : "تقييم معدّل",
            $"{r.DisplayName}: {r.Rating} من 5", "/admin/reviews");
        return ServiceResult<MyReviewDto>.Ok(new MyReviewDto(r.Rating, r.Comment, r.AllowPublish, r.Status, r.TeacherReply, r.UpdatedAt));
    }

    public async Task<ServiceResult> DeleteMineAsync(Guid userId, CancellationToken ct = default)
    {
        await _db.Set<TeacherReview>().Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        return ServiceResult.Ok();
    }

    private async Task<(string Role, string ShortName)?> AuthorAsync(Guid userId, CancellationToken ct)
    {
        var s = await _db.Set<Student>().AsNoTracking().Where(x => x.UserId == userId).Select(x => x.FullName).FirstOrDefaultAsync(ct);
        if (s is not null) return ("Student", ShortName(s));
        var p = await _db.Set<Parent>().AsNoTracking().Where(x => x.UserId == userId).Select(x => x.FullName).FirstOrDefaultAsync(ct);
        return p is not null ? ("Parent", ShortName(p)) : null;
    }

    /// "محمد فرج الله" becomes "محمد ف." so a full name is never published.
    private static string ShortName(string full)
    {
        var parts = full.Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (parts.Length == 0) return "مستخدم";
        return parts.Length == 1 ? parts[0] : $"{parts[0]} {parts[1][0]}.";
    }

    // ---------------- teacher ----------------

    public async Task<IReadOnlyList<ReviewAdminDto>> ListAsync(ReviewStatus? status, CancellationToken ct = default)
    {
        var q = _db.Set<TeacherReview>().AsNoTracking();
        if (status is { } st) q = q.Where(x => x.Status == st);
        return await q.OrderByDescending(x => x.UpdatedAt).Take(300)
            .Select(x => new ReviewAdminDto(x.Id, x.DisplayName, x.AuthorRole, x.Rating, x.Comment, x.AllowPublish, x.Status, x.TeacherReply, x.CreatedAt, x.UpdatedAt))
            .ToListAsync(ct);
    }

    public async Task<ReviewAdminSummaryDto> AdminSummaryAsync(CancellationToken ct = default)
    {
        var all = await SummaryOfAsync(_db.Set<TeacherReview>().AsNoTracking().Where(x => x.Status != ReviewStatus.Hidden), ct);
        var pending = await _db.Set<TeacherReview>().CountAsync(x => x.Status == ReviewStatus.Pending, ct);
        var now = _clock.GetUtcNow();
        var d30 = now.AddDays(-30);
        var d60 = now.AddDays(-60);
        var recent = await _db.Set<TeacherReview>().AsNoTracking().Where(x => x.Status != ReviewStatus.Hidden && x.CreatedAt >= d60)
            .Select(x => new { x.Rating, x.CreatedAt }).ToListAsync(ct);
        var cur = recent.Where(x => x.CreatedAt >= d30).ToList();
        var prev = recent.Where(x => x.CreatedAt < d30).ToList();
        return new ReviewAdminSummaryDto(all, pending, cur.Count > 0 ? Math.Round(cur.Average(x => x.Rating), 1) : null, cur.Count,
            prev.Count > 0 ? Math.Round(prev.Average(x => x.Rating), 1) : null);
    }

    public async Task<ServiceResult> SetStatusAsync(Guid id, ReviewStatus status, CancellationToken ct = default)
    {
        var r = await _db.Set<TeacherReview>().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (r is null) return ServiceResult.Fail(ErrorCodes.NotFound, "التقييم غير موجود");
        if (status == ReviewStatus.Approved && !r.AllowPublish)
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "صاحب التقييم لم يسمح بنشره");
        r.Status = status;
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> ReplyAsync(Guid id, string? reply, CancellationToken ct = default)
    {
        var r = await _db.Set<TeacherReview>().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (r is null) return ServiceResult.Fail(ErrorCodes.NotFound, "التقييم غير موجود");
        var text = string.IsNullOrWhiteSpace(reply) ? null : reply.Trim();
        if (text is { Length: > 500 }) return ServiceResult.Fail(ErrorCodes.ValidationFailed, "الرد طويل (الحد 500 حرف)");
        r.TeacherReply = text;
        r.RepliedAt = text is null ? null : _clock.GetUtcNow();
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> DeleteAsync(Guid id, CancellationToken ct = default)
    {
        var n = await _db.Set<TeacherReview>().Where(x => x.Id == id).ExecuteDeleteAsync(ct);
        return n == 0 ? ServiceResult.Fail(ErrorCodes.NotFound, "التقييم غير موجود") : ServiceResult.Ok();
    }

    // ---------------- public ----------------

    private IQueryable<TeacherReview> PublicSet() =>
        _db.Set<TeacherReview>().AsNoTracking().Where(x => x.Status == ReviewStatus.Approved && x.AllowPublish);

    public Task<ReviewSummaryDto> PublicSummaryAsync(CancellationToken ct = default) => SummaryOfAsync(PublicSet(), ct);

    public async Task<IReadOnlyList<PublicReviewDto>> ListPublicAsync(int? stars, int take, CancellationToken ct = default)
    {
        take = Math.Clamp(take, 1, 100);
        var q = PublicSet();
        if (stars is >= 1 and <= 5) q = q.Where(x => x.Rating == stars);
        var rows = await q.OrderByDescending(x => x.Rating >= 4 && x.Comment != null).ThenByDescending(x => x.CreatedAt).Take(take)
            .Select(x => new { x.Id, x.DisplayName, x.AuthorRole, x.Rating, x.Comment, x.TeacherReply, x.CreatedAt }).ToListAsync(ct);
        return rows.Select(x => new PublicReviewDto(x.Id, x.DisplayName, x.AuthorRole, x.Rating, x.Comment, x.TeacherReply,
            DateOnly.FromDateTime(x.CreatedAt.ToOffset(SaudiOffset).DateTime))).ToList();
    }

    private static async Task<ReviewSummaryDto> SummaryOfAsync(IQueryable<TeacherReview> q, CancellationToken ct)
    {
        var groups = await q.GroupBy(x => x.Rating).Select(g => new { Rating = g.Key, N = g.Count() }).ToListAsync(ct);
        var dist = new int[5];
        foreach (var g in groups) if (g.Rating is >= 1 and <= 5) dist[g.Rating - 1] = g.N;
        var count = dist.Sum();
        var avg = count == 0 ? 0 : Math.Round(Enumerable.Range(0, 5).Sum(i => (i + 1) * dist[i]) / (double)count, 1);
        return new ReviewSummaryDto(avg, count, dist);
    }
}

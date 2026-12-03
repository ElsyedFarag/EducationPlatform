using EducationPlatform.Application.Common;
using EducationPlatform.Application.PublicSite;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.PublicSite;

public class PublicSiteService : IPublicSiteService
{
    private const string NotFound = "المحتوى غير موجود أو غير متاح";
    private readonly AppDbContext _db;
    public PublicSiteService(AppDbContext db) => _db = db;

    private IQueryable<Course> PublicCourses() =>
        _db.Set<Course>().AsNoTracking().Where(c => c.IsPublished && c.Access == CourseAccess.Public);

    public async Task<RegistrationOptionsDto> RegistrationOptionsAsync(CancellationToken ct = default)
    {
        var grades = await _db.Set<Grade>().AsNoTracking().Where(g => g.IsActive)
            .OrderBy(g => g.SortOrder).ThenBy(g => g.Name)
            .Select(g => new GradeOptionDto(g.Id, g.Name, g.Stage)).ToListAsync(ct);
        var years = await _db.Set<AcademicYear>().AsNoTracking()
            .OrderByDescending(y => y.IsCurrent).ThenByDescending(y => y.StartDate)
            .Select(y => new YearOptionDto(y.Id, y.Name, y.IsCurrent)).ToListAsync(ct);
        return new RegistrationOptionsDto(grades, years);
    }

    public async Task<IReadOnlyList<PublicCourseDto>> ListCoursesAsync(CancellationToken ct = default) =>
        await PublicCourses().OrderByDescending(c => c.CreatedAt).Take(50)
            .Select(c => new PublicCourseDto(c.Id, c.Title, c.Description, c.Subject.Name, c.Grade.Name,
                c.Modules.SelectMany(m => m.Lessons).Count(l => l.IsPublished)))
            .ToListAsync(ct);

    public async Task<ServiceResult<PublicCourseDetailDto>> GetCourseAsync(Guid id, CancellationToken ct = default)
    {
        var c = await PublicCourses().AsSplitQuery()
            .Include(x => x.Grade).Include(x => x.Subject)
            .Include(x => x.Modules).ThenInclude(m => m.Lessons)
            .FirstOrDefaultAsync(x => x.Id == id, ct);
        if (c is null) return ServiceResult<PublicCourseDetailDto>.Fail(ErrorCodes.NotFound, NotFound);

        var modules = c.Modules.OrderBy(m => m.SortOrder)
            .Select(m => new PublicModuleDto(m.Id, m.Title, m.Description,
                m.Lessons.Where(l => l.IsPublished).OrderBy(l => l.SortOrder)
                    .Select(l => new PublicLessonSummaryDto(l.Id, l.Title, l.Type, l.VideoDurationMinutes)).ToList()))
            .Where(m => m.Lessons.Count > 0).ToList();

        return ServiceResult<PublicCourseDetailDto>.Ok(new PublicCourseDetailDto(
            c.Id, c.Title, c.Description, c.Subject.Name, c.Grade.Name, modules.Sum(m => m.Lessons.Count), modules));
    }

    public async Task<ServiceResult<PublicLessonDto>> GetLessonAsync(Guid id, CancellationToken ct = default)
    {
        var l = await _db.Set<Lesson>().AsNoTracking()
            .Where(x => x.Id == id && x.IsPublished && x.Module.Course.IsPublished && x.Module.Course.Access == CourseAccess.Public)
            .Select(x => new { x.Id, x.Module.CourseId, CourseTitle = x.Module.Course.Title, x.Title, x.Type, x.VideoUrl,
                x.VideoDurationMinutes, x.ExternalUrl, x.TextContent })
            .FirstOrDefaultAsync(ct);
        if (l is null) return ServiceResult<PublicLessonDto>.Fail(ErrorCodes.NotFound, NotFound);

        var order = await _db.Set<Lesson>().AsNoTracking()
            .Where(x => x.Module.CourseId == l.CourseId && x.IsPublished)
            .OrderBy(x => x.Module.SortOrder).ThenBy(x => x.SortOrder).Select(x => x.Id).ToListAsync(ct);
        var idx = order.IndexOf(id);

        return ServiceResult<PublicLessonDto>.Ok(new PublicLessonDto(
            l.Id, l.CourseId, l.CourseTitle, l.Title, l.Type, l.VideoUrl, l.VideoDurationMinutes, l.ExternalUrl, l.TextContent,
            idx > 0 ? order[idx - 1] : null, idx >= 0 && idx < order.Count - 1 ? order[idx + 1] : null));
    }
}

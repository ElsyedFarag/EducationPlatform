using EducationPlatform.Application.Assignments;
using EducationPlatform.Application.Common;
using EducationPlatform.Application.Payments;
using EducationPlatform.Application.Quizzes;
using EducationPlatform.Application.Portal;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Portal;

public class ParentPortalService : IParentPortalService
{
    private const string NotFoundMessage = "الطالب غير موجود أو غير مرتبط بحسابك";

    private readonly AppDbContext _db;
    private readonly IStudentPortalService _portal;
    private readonly IStudentClassService _classes;
    private readonly IStudentAssignmentService _assignments;
    private readonly IStudentPaymentService _payments;
    private readonly IStudentQuizService _quizzes;
    private readonly TimeProvider _clock;

    public ParentPortalService(AppDbContext db, IStudentPortalService portal, IStudentClassService classes,
        IStudentAssignmentService assignments, IStudentPaymentService payments,
        IStudentQuizService quizzes, TimeProvider clock)
    {
        _db = db; _portal = portal; _classes = classes; _assignments = assignments; _payments = payments; _quizzes = quizzes; _clock = clock;
    }

    public async Task<ServiceResult<IReadOnlyList<ChildSummaryDto>>> ListChildrenAsync(Guid userId, CancellationToken ct = default)
    {
        var kids = await _db.ParentStudents.AsNoTracking()
            .Where(l => l.Parent.UserId == userId)
            .Select(l => new { l.StudentId, l.Student.UserId, l.Student.FullName })
            .ToListAsync(ct);

        var userIds = kids.Select(k => k.UserId).ToList();
        var statuses = await _db.Users.AsNoTracking()
            .Where(u => userIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, u => u.Status, ct);

        var now = _clock.GetUtcNow();
        var result = new List<ChildSummaryDto>();

        foreach (var kid in kids.OrderBy(k => k.FullName))
        {
            // Reuse the student services: the child sees exactly what the parent sees (minus actions).
            var profile = await _portal.GetProfileAsync(kid.UserId, ct);
            var courses = await _portal.ListCoursesAsync(kid.UserId, ct);
            var attendance = await _classes.MyAttendanceAsync(kid.UserId, ct);
            var classes = await _classes.ListAsync(kid.UserId, now.AddHours(-3), now.AddDays(30), ct);
            if (!profile.Succeeded) continue;

            var next = classes.Data?
                .Where(c => c.Status == LiveClassStatus.Scheduled && c.StartsAt.AddMinutes(c.DurationMinutes) >= now)
                .OrderBy(c => c.StartsAt)
                .FirstOrDefault();

            result.Add(new ChildSummaryDto(
                kid.StudentId, profile.Data!.FullName, profile.Data.GradeName, profile.Data.AcademicYearName,
                statuses.GetValueOrDefault(kid.UserId), courses.Data?.Count ?? 0,
                attendance.Data?.RatePercent, next));
        }

        IReadOnlyList<ChildSummaryDto> list = result;
        return ServiceResult<IReadOnlyList<ChildSummaryDto>>.Ok(list);
    }

    public async Task<ServiceResult<ChildDetailDto>> GetChildAsync(Guid userId, Guid studentId, CancellationToken ct = default)
    {
        // Ownership check: this exact parent must be linked to this exact student.
        var kid = await _db.ParentStudents.AsNoTracking()
            .Where(l => l.Parent.UserId == userId && l.StudentId == studentId)
            .Select(l => new { l.Student.UserId })
            .FirstOrDefaultAsync(ct);
        if (kid is null) return ServiceResult<ChildDetailDto>.Fail(ErrorCodes.NotFound, NotFoundMessage);

        var status = await _db.Users.AsNoTracking().Where(u => u.Id == kid.UserId).Select(u => u.Status).FirstAsync(ct);

        var profile = await _portal.GetProfileAsync(kid.UserId, ct);
        var courses = await _portal.ListCoursesAsync(kid.UserId, ct);
        var attendance = await _classes.MyAttendanceAsync(kid.UserId, ct);
        var now = _clock.GetUtcNow();
        var classes = await _classes.ListAsync(kid.UserId, now.AddDays(-30), now.AddDays(30), ct);
        var assignments = await _assignments.ListAsync(kid.UserId, ct);
        var payments = await _payments.ListAsync(kid.UserId, ct);
        var quizzes = await _quizzes.ListAsync(kid.UserId, ct);

        if (!profile.Succeeded || !attendance.Succeeded)
            return ServiceResult<ChildDetailDto>.Fail(ErrorCodes.NotFound, NotFoundMessage);

        return ServiceResult<ChildDetailDto>.Ok(new ChildDetailDto(
            studentId, status, profile.Data!,
            courses.Data ?? new List<PortalCourseDto>(),
            classes.Data ?? new List<StudentClassDto>(),
            attendance.Data!,
            assignments.Data ?? new List<StudentAssignmentListItemDto>(),
            payments.Data ?? new List<StudentPaymentDto>(),
            quizzes.Data ?? new List<StudentQuizListItemDto>()));
    }
}

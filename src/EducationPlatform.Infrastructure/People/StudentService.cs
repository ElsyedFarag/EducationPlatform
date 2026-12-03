using EducationPlatform.Application.Common;
using EducationPlatform.Application.People;
using EducationPlatform.Domain.Constants;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Identity;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.People;

public class StudentService : IStudentService
{
    private readonly AppDbContext _db;
    private readonly UserManager<ApplicationUser> _users;

    public StudentService(AppDbContext db, UserManager<ApplicationUser> users)
    {
        _db = db; _users = users;
    }

    public async Task<IReadOnlyList<StudentListItemDto>> ListAsync(
        string? search, Guid? gradeId, AccountStatus? status, CancellationToken ct = default) =>
        await BuildList(search, gradeId, status).ToListAsync(ct);

    public async Task<(IReadOnlyList<StudentListItemDto> Items, int Total)> PageAsync(
        string? search, Guid? gradeId, AccountStatus? status, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var q = BuildList(search, gradeId, status);
        var total = await q.CountAsync(ct);
        var items = await q.Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return (items, total);
    }

    private IQueryable<StudentListItemDto> BuildList(string? search, Guid? gradeId, AccountStatus? status)
    {
        var query = _db.Students.AsNoTracking()
            .Join(_db.Users, s => s.UserId, u => u.Id, (s, u) => new { s, u });

        if (gradeId.HasValue)
        {
            var gid = gradeId.Value;
            query = query.Where(x => x.s.GradeId == gid);
        }
        if (status.HasValue)
        {
            var st = status.Value;
            query = query.Where(x => x.u.Status == st);
        }
        if (!string.IsNullOrWhiteSpace(search))
        {
            var t = search.Trim();
            query = query.Where(x =>
                x.s.FullName.Contains(t) ||
                (x.u.Email != null && x.u.Email.Contains(t)) ||
                (x.s.PhoneNumber != null && x.s.PhoneNumber.Contains(t)));
        }

        return query
            .OrderBy(x => x.s.FullName).ThenBy(x => x.s.Id)
            .Select(x => new StudentListItemDto(
                x.s.Id, x.u.Id, x.s.FullName, x.u.Email ?? "", x.s.PhoneNumber,
                x.s.GradeId, x.s.Grade == null ? null : x.s.Grade.Name,
                x.s.AcademicYearId, x.s.AcademicYear == null ? null : x.s.AcademicYear.Name,
                x.u.Status, x.s.CreatedAt, x.s.Parents.Count));
    }

    public async Task<StudentDetailDto?> GetAsync(Guid id, CancellationToken ct = default)
    {
        var s = await _db.Students.AsNoTracking()
            .Include(x => x.Grade)
            .Include(x => x.AcademicYear)
            .Include(x => x.Parents).ThenInclude(p => p.Parent)
            .FirstOrDefaultAsync(x => x.Id == id, ct);
        if (s is null) return null;

        var user = await _db.Users.AsNoTracking().FirstAsync(u => u.Id == s.UserId, ct);

        var parentUserIds = s.Parents.Select(p => p.Parent.UserId).ToList();
        var emails = await _db.Users.AsNoTracking()
            .Where(u => parentUserIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, u => u.Email ?? "", ct);

        var parents = s.Parents
            .Select(p => new ParentSummaryDto(p.ParentId, p.Parent.FullName,
                emails.GetValueOrDefault(p.Parent.UserId, ""), p.Parent.PhoneNumber))
            .OrderBy(p => p.FullName)
            .ToList();

        return new StudentDetailDto(
            s.Id, user.Id, s.FullName, user.Email ?? "", s.PhoneNumber,
            s.GradeId, s.Grade?.Name, s.AcademicYearId, s.AcademicYear?.Name,
            user.Status, s.CreatedAt, parents.Count, s.TeacherNotes, parents);
    }

    public async Task<ServiceResult<StudentDetailDto>> CreateAsync(
        CreateStudentRequest req, Guid actorId, CancellationToken ct = default)
    {
        var bad = await ValidateRefsAsync(req.GradeId, req.AcademicYearId, ct);
        if (bad is not null) return ServiceResult<StudentDetailDto>.Fail(bad.ErrorCode!, bad.Message);

        await using var tx = await _db.Database.BeginTransactionAsync(ct);

        var account = await AccountCreator.CreateApprovedAsync(_users, req.Email, req.Password, Roles.Student);
        if (!account.Succeeded)
            return ServiceResult<StudentDetailDto>.Fail(account.ErrorCode!, account.Message);

        var student = new Student
        {
            UserId = account.Data!.Id,
            FullName = req.FullName.Trim(),
            PhoneNumber = Clean(req.PhoneNumber),
            GradeId = req.GradeId,
            AcademicYearId = req.AcademicYearId,
            TeacherNotes = Clean(req.TeacherNotes)
        };
        _db.Students.Add(student);
        _db.AuditLogs.Add(Audit(actorId, "Student.Create", student.Id));

        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return ServiceResult<StudentDetailDto>.Ok((await GetAsync(student.Id, ct))!);
    }

    public async Task<ServiceResult<StudentDetailDto>> UpdateAsync(
        Guid id, UpdateStudentRequest req, Guid actorId, CancellationToken ct = default)
    {
        var student = await _db.Students.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (student is null) return ServiceResult<StudentDetailDto>.Fail(ErrorCodes.NotFound, "الطالب غير موجود");

        var bad = await ValidateRefsAsync(req.GradeId, req.AcademicYearId, ct);
        if (bad is not null) return ServiceResult<StudentDetailDto>.Fail(bad.ErrorCode!, bad.Message);

        student.FullName = req.FullName.Trim();
        student.PhoneNumber = Clean(req.PhoneNumber);
        student.GradeId = req.GradeId;
        student.AcademicYearId = req.AcademicYearId;
        student.TeacherNotes = Clean(req.TeacherNotes);
        _db.AuditLogs.Add(Audit(actorId, "Student.Update", student.Id));

        await _db.SaveChangesAsync(ct);
        return ServiceResult<StudentDetailDto>.Ok((await GetAsync(id, ct))!);
    }

    public async Task<ServiceResult> LinkParentAsync(Guid studentId, Guid parentId, Guid actorId, CancellationToken ct = default)
    {
        if (!await _db.Students.AnyAsync(s => s.Id == studentId, ct))
            return ServiceResult.Fail(ErrorCodes.NotFound, "الطالب غير موجود");
        if (!await _db.Parents.AnyAsync(p => p.Id == parentId, ct))
            return ServiceResult.Fail(ErrorCodes.NotFound, "ولي الأمر غير موجود");

        if (await _db.ParentStudents.AnyAsync(l => l.ParentId == parentId && l.StudentId == studentId, ct))
            return ServiceResult.Ok(); // already linked

        _db.ParentStudents.Add(new ParentStudent { ParentId = parentId, StudentId = studentId });
        _db.AuditLogs.Add(Audit(actorId, "Student.LinkParent", studentId, $"parent {parentId}"));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult> UnlinkParentAsync(Guid studentId, Guid parentId, Guid actorId, CancellationToken ct = default)
    {
        var link = await _db.ParentStudents
            .FirstOrDefaultAsync(l => l.ParentId == parentId && l.StudentId == studentId, ct);
        if (link is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الارتباط غير موجود");

        _db.ParentStudents.Remove(link);
        _db.AuditLogs.Add(Audit(actorId, "Student.UnlinkParent", studentId, $"parent {parentId}"));
        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    private async Task<ServiceResult?> ValidateRefsAsync(Guid? gradeId, Guid? yearId, CancellationToken ct)
    {
        if (gradeId.HasValue && !await _db.Set<Grade>().AnyAsync(g => g.Id == gradeId, ct))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "الصف المحدد غير موجود");
        if (yearId.HasValue && !await _db.Set<AcademicYear>().AnyAsync(y => y.Id == yearId, ct))
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "السنة الدراسية المحددة غير موجودة");
        return null;
    }

    private static string? Clean(string? v) => string.IsNullOrWhiteSpace(v) ? null : v.Trim();

    private static AuditLog Audit(Guid actorId, string action, Guid entityId, string? details = null) => new()
    {
        ActorUserId = actorId, Action = action, EntityType = "Student",
        EntityId = entityId.ToString(), Details = details
    };
}

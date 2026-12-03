using EducationPlatform.Application.Academic;
using EducationPlatform.Application.Common;
using EducationPlatform.Domain.Common;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Academic;

public class AcademicService : IAcademicService
{
    private readonly AppDbContext _db;
    public AcademicService(AppDbContext db) => _db = db;

    // ---------------- Academic years ----------------
    public async Task<IReadOnlyList<AcademicYearDto>> ListYearsAsync(CancellationToken ct = default) =>
        await _db.Set<AcademicYear>().AsNoTracking()
            .OrderByDescending(y => y.StartDate)
            .Select(y => new AcademicYearDto(y.Id, y.Name, y.StartDate, y.EndDate, y.IsCurrent))
            .ToListAsync(ct);

    public Task<ServiceResult<AcademicYearDto>> CreateYearAsync(AcademicYearRequest req, CancellationToken ct = default) =>
        SaveYearAsync(null, req, ct);

    public Task<ServiceResult<AcademicYearDto>> UpdateYearAsync(Guid id, AcademicYearRequest req, CancellationToken ct = default) =>
        SaveYearAsync(id, req, ct);

    private async Task<ServiceResult<AcademicYearDto>> SaveYearAsync(Guid? id, AcademicYearRequest req, CancellationToken ct)
    {
        if (req.EndDate <= req.StartDate)
            return ServiceResult<AcademicYearDto>.Fail(ErrorCodes.ValidationFailed, "تاريخ النهاية يجب أن يكون بعد تاريخ البداية");

        var name = req.Name.Trim();
        var selfId = id ?? Guid.Empty;
        if (await _db.Set<AcademicYear>().AnyAsync(y => y.Name == name && y.Id != selfId, ct))
            return ServiceResult<AcademicYearDto>.Fail(ErrorCodes.ValidationFailed, "اسم السنة الدراسية مستخدم بالفعل");

        AcademicYear year;
        if (id is null)
        {
            year = new AcademicYear();
            _db.Add(year);
        }
        else
        {
            var found = await _db.Set<AcademicYear>().FirstOrDefaultAsync(y => y.Id == id, ct);
            if (found is null)
                return ServiceResult<AcademicYearDto>.Fail(ErrorCodes.NotFound, "السنة الدراسية غير موجودة");
            year = found;
        }

        year.Name = name;
        year.StartDate = req.StartDate;
        year.EndDate = req.EndDate;
        year.IsCurrent = req.IsCurrent;

        if (year.IsCurrent) // only one current year
        {
            var others = await _db.Set<AcademicYear>().Where(y => y.IsCurrent && y.Id != year.Id).ToListAsync(ct);
            foreach (var o in others) o.IsCurrent = false;
        }

        await _db.SaveChangesAsync(ct);
        return ServiceResult<AcademicYearDto>.Ok(new AcademicYearDto(year.Id, year.Name, year.StartDate, year.EndDate, year.IsCurrent));
    }

    public Task<ServiceResult> DeleteYearAsync(Guid id, CancellationToken ct = default) =>
        DeleteAsync<AcademicYear>(id, "السنة الدراسية غير موجودة", ct);

    // ---------------- Defaults ----------------
    private static readonly (string Stage, string[] Grades)[] DefaultStages =
    {
        ("ابتدائي", new[] { "الأول الابتدائي", "الثاني الابتدائي", "الثالث الابتدائي", "الرابع الابتدائي", "الخامس الابتدائي", "السادس الابتدائي" }),
        ("متوسط", new[] { "الأول المتوسط", "الثاني المتوسط", "الثالث المتوسط" }),
        ("ثانوي", new[] { "الأول الثانوي", "الثاني الثانوي", "الثالث الثانوي" }),
    };

    public async Task<ServiceResult<SeedDefaultsResult>> SeedDefaultsAsync(CancellationToken ct = default)
    {
        var existing = (await _db.Set<Grade>().Select(g => g.Name).ToListAsync(ct)).ToHashSet();
        int order = 1, added = 0;
        foreach (var (stage, names) in DefaultStages)
            foreach (var name in names)
            {
                if (!existing.Contains(name))
                {
                    _db.Add(new Grade { Name = name, Stage = stage, SortOrder = order, IsActive = true });
                    added++;
                }
                order++;
            }

        var yearAdded = false;
        if (!await _db.Set<AcademicYear>().AnyAsync(ct))
        {
            var today = DateTime.UtcNow;
            var start = today.Month >= 8 ? today.Year : today.Year - 1; // the school year starts in late summer
            _db.Add(new AcademicYear
            {
                Name = $"{start}-{start + 1}",
                StartDate = new DateOnly(start, 8, 25),
                EndDate = new DateOnly(start + 1, 6, 30),
                IsCurrent = true
            });
            yearAdded = true;
        }

        if (added > 0 || yearAdded) await _db.SaveChangesAsync(ct);
        return ServiceResult<SeedDefaultsResult>.Ok(new SeedDefaultsResult(added, yearAdded));
    }

    // ---------------- Grades ----------------
    public async Task<IReadOnlyList<GradeDto>> ListGradesAsync(CancellationToken ct = default) =>
        await _db.Set<Grade>().AsNoTracking()
            .OrderBy(g => g.SortOrder).ThenBy(g => g.Name)
            .Select(g => new GradeDto(g.Id, g.Name, g.Stage, g.SortOrder, g.IsActive,
                g.Subjects.Select(s => s.SubjectId).ToList()))
            .ToListAsync(ct);

    public Task<ServiceResult<GradeDto>> CreateGradeAsync(GradeRequest req, CancellationToken ct = default) =>
        SaveGradeAsync(null, req, ct);

    public Task<ServiceResult<GradeDto>> UpdateGradeAsync(Guid id, GradeRequest req, CancellationToken ct = default) =>
        SaveGradeAsync(id, req, ct);

    private async Task<ServiceResult<GradeDto>> SaveGradeAsync(Guid? id, GradeRequest req, CancellationToken ct)
    {
        var name = req.Name.Trim();
        var selfId = id ?? Guid.Empty;
        if (await _db.Set<Grade>().AnyAsync(g => g.Name == name && g.Id != selfId, ct))
            return ServiceResult<GradeDto>.Fail(ErrorCodes.ValidationFailed, "اسم الصف مستخدم بالفعل");

        Grade grade;
        if (id is null)
        {
            grade = new Grade();
            _db.Add(grade);
        }
        else
        {
            var found = await _db.Set<Grade>().Include(g => g.Subjects).FirstOrDefaultAsync(g => g.Id == id, ct);
            if (found is null) return ServiceResult<GradeDto>.Fail(ErrorCodes.NotFound, "الصف غير موجود");
            grade = found;
        }

        grade.Name = name;
        grade.Stage = string.IsNullOrWhiteSpace(req.Stage) ? null : req.Stage.Trim();
        grade.SortOrder = req.SortOrder;
        grade.IsActive = req.IsActive;

        await _db.SaveChangesAsync(ct);
        return ServiceResult<GradeDto>.Ok(new GradeDto(grade.Id, grade.Name, grade.Stage, grade.SortOrder, grade.IsActive,
            grade.Subjects.Select(s => s.SubjectId).ToList()));
    }

    public Task<ServiceResult> DeleteGradeAsync(Guid id, CancellationToken ct = default) =>
        DeleteAsync<Grade>(id, "الصف غير موجود", ct);

    /// Replaces the whole set of subjects linked to a grade.
    public async Task<ServiceResult> SetGradeSubjectsAsync(Guid gradeId, IReadOnlyCollection<Guid> subjectIds, CancellationToken ct = default)
    {
        var grade = await _db.Set<Grade>().Include(g => g.Subjects).FirstOrDefaultAsync(g => g.Id == gradeId, ct);
        if (grade is null) return ServiceResult.Fail(ErrorCodes.NotFound, "الصف غير موجود");

        var wanted = subjectIds.Distinct().ToList();
        var existing = await _db.Set<Subject>().Where(s => wanted.Contains(s.Id)).Select(s => s.Id).ToListAsync(ct);
        if (existing.Count != wanted.Count)
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "بعض المواد المحددة غير موجودة");

        foreach (var link in grade.Subjects.Where(l => !wanted.Contains(l.SubjectId)).ToList())
            _db.Set<GradeSubject>().Remove(link);

        var current = grade.Subjects.Select(l => l.SubjectId).ToHashSet();
        foreach (var sid in wanted.Where(s => !current.Contains(s)))
            _db.Set<GradeSubject>().Add(new GradeSubject { GradeId = gradeId, SubjectId = sid });

        await _db.SaveChangesAsync(ct);
        return ServiceResult.Ok();
    }

    // ---------------- Subjects ----------------
    public async Task<IReadOnlyList<SubjectDto>> ListSubjectsAsync(CancellationToken ct = default) =>
        await _db.Set<Subject>().AsNoTracking()
            .OrderBy(s => s.Name)
            .Select(s => new SubjectDto(s.Id, s.Name, s.Description, s.IsActive))
            .ToListAsync(ct);

    public Task<ServiceResult<SubjectDto>> CreateSubjectAsync(SubjectRequest req, CancellationToken ct = default) =>
        SaveSubjectAsync(null, req, ct);

    public Task<ServiceResult<SubjectDto>> UpdateSubjectAsync(Guid id, SubjectRequest req, CancellationToken ct = default) =>
        SaveSubjectAsync(id, req, ct);

    private async Task<ServiceResult<SubjectDto>> SaveSubjectAsync(Guid? id, SubjectRequest req, CancellationToken ct)
    {
        var name = req.Name.Trim();
        var selfId = id ?? Guid.Empty;
        if (await _db.Set<Subject>().AnyAsync(s => s.Name == name && s.Id != selfId, ct))
            return ServiceResult<SubjectDto>.Fail(ErrorCodes.ValidationFailed, "اسم المادة مستخدم بالفعل");

        Subject subject;
        if (id is null)
        {
            subject = new Subject();
            _db.Add(subject);
        }
        else
        {
            var found = await _db.Set<Subject>().FirstOrDefaultAsync(s => s.Id == id, ct);
            if (found is null) return ServiceResult<SubjectDto>.Fail(ErrorCodes.NotFound, "المادة غير موجودة");
            subject = found;
        }

        subject.Name = name;
        subject.Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim();
        subject.IsActive = req.IsActive;

        await _db.SaveChangesAsync(ct);
        return ServiceResult<SubjectDto>.Ok(new SubjectDto(subject.Id, subject.Name, subject.Description, subject.IsActive));
    }

    public Task<ServiceResult> DeleteSubjectAsync(Guid id, CancellationToken ct = default) =>
        DeleteAsync<Subject>(id, "المادة غير موجودة", ct);

    // ---------------- shared ----------------
    private async Task<ServiceResult> DeleteAsync<T>(Guid id, string notFoundMessage, CancellationToken ct) where T : BaseEntity
    {
        var entity = await _db.Set<T>().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return ServiceResult.Fail(ErrorCodes.NotFound, notFoundMessage);
        _db.Remove(entity);
        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            return ServiceResult.Fail(ErrorCodes.ValidationFailed, "لا يمكن الحذف لأن العنصر مستخدم في بيانات أخرى (مثل الطلاب)");
        }
        return ServiceResult.Ok();
    }
}

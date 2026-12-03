using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Academic;

public interface IAcademicService
{
    Task<IReadOnlyList<AcademicYearDto>> ListYearsAsync(CancellationToken ct = default);
    Task<ServiceResult<AcademicYearDto>> CreateYearAsync(AcademicYearRequest request, CancellationToken ct = default);
    Task<ServiceResult<AcademicYearDto>> UpdateYearAsync(Guid id, AcademicYearRequest request, CancellationToken ct = default);
    Task<ServiceResult> DeleteYearAsync(Guid id, CancellationToken ct = default);

    Task<IReadOnlyList<GradeDto>> ListGradesAsync(CancellationToken ct = default);
    Task<ServiceResult<GradeDto>> CreateGradeAsync(GradeRequest request, CancellationToken ct = default);
    Task<ServiceResult<GradeDto>> UpdateGradeAsync(Guid id, GradeRequest request, CancellationToken ct = default);
    Task<ServiceResult> DeleteGradeAsync(Guid id, CancellationToken ct = default);
    Task<ServiceResult> SetGradeSubjectsAsync(Guid gradeId, IReadOnlyCollection<Guid> subjectIds, CancellationToken ct = default);

    /// Adds the usual stages and grades (and the current school year) that do not exist yet. Never changes or removes anything.
    Task<ServiceResult<SeedDefaultsResult>> SeedDefaultsAsync(CancellationToken ct = default);

    Task<IReadOnlyList<SubjectDto>> ListSubjectsAsync(CancellationToken ct = default);
    Task<ServiceResult<SubjectDto>> CreateSubjectAsync(SubjectRequest request, CancellationToken ct = default);
    Task<ServiceResult<SubjectDto>> UpdateSubjectAsync(Guid id, SubjectRequest request, CancellationToken ct = default);
    Task<ServiceResult> DeleteSubjectAsync(Guid id, CancellationToken ct = default);
}

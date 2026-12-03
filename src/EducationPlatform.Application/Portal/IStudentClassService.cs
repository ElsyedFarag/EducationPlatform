using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Portal;

public interface IStudentClassService
{
    Task<ServiceResult<IReadOnlyList<StudentClassDto>>> ListAsync(Guid userId, DateTimeOffset? from, DateTimeOffset? to, CancellationToken ct = default);
    /// Returns the meeting link only if the student is invited AND the join window is open (checked on the server clock).
    Task<ServiceResult<JoinInfoDto>> JoinAsync(Guid userId, Guid classId, CancellationToken ct = default);
    /// Self check-in with the code the teacher opened. Never overrides a record the teacher already set.
    Task<ServiceResult<CheckInResultDto>> CheckInAsync(Guid userId, Guid classId, string code, CancellationToken ct = default);
    Task<ServiceResult<MyAttendanceDto>> MyAttendanceAsync(Guid userId, CancellationToken ct = default);
}

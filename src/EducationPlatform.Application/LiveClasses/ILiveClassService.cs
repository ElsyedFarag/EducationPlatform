using EducationPlatform.Application.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.LiveClasses;

public interface ILiveClassService
{
    Task<IReadOnlyList<LiveClassListItemDto>> ListAsync(DateTimeOffset? from, DateTimeOffset? to, Guid? groupId, LiveClassStatus? status, CancellationToken ct = default);
    Task<LiveClassDetailDto?> GetAsync(Guid id, CancellationToken ct = default);
    Task<ServiceResult<LiveClassDetailDto>> CreateAsync(LiveClassRequest request, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult<LiveClassDetailDto>> UpdateAsync(Guid id, LiveClassRequest request, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> SetStatusAsync(Guid id, LiveClassStatus status, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> DeleteAsync(Guid id, Guid actorId, CancellationToken ct = default);

    Task<ServiceResult> AddParticipantsAsync(Guid id, IReadOnlyCollection<Guid> studentIds, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> RemoveParticipantAsync(Guid id, Guid studentId, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> SaveAttendanceAsync(Guid id, IReadOnlyList<AttendanceRecordRequest> records, Guid actorId, CancellationToken ct = default);

    Task<ServiceResult<CheckInDto>> OpenCheckInAsync(Guid id, int minutes, Guid actorId, CancellationToken ct = default);
    Task<ServiceResult> CloseCheckInAsync(Guid id, Guid actorId, CancellationToken ct = default);

    Task<ServiceResult<GenerateClassesResult>> GenerateFromGroupAsync(GenerateClassesRequest request, Guid actorId, CancellationToken ct = default);

    Task<ServiceResult<AttendanceReportDto>> AttendanceReportAsync(string month, Guid? groupId, CancellationToken ct = default);
}

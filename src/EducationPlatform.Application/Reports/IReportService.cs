namespace EducationPlatform.Application.Reports;

public record MonthPoint(string Month, decimal Value);

public record UnpaidMemberDto(Guid StudentId, string StudentName, Guid GroupId, string GroupName);

public record UpcomingClassDto(Guid Id, string Title, DateTimeOffset StartsAt, string? GroupName);

public record DashboardDto(
    int Students,
    int PendingRegistrations,
    int ActiveGroups,
    int PublishedCourses,
    decimal MonthRevenue,
    int PendingPayments,
    int UpcomingClassesCount,
    double? AttendanceRate30Days,
    int UngradedSubmissions,
    IReadOnlyList<MonthPoint> Revenue,
    IReadOnlyList<MonthPoint> NewStudents,
    IReadOnlyList<UpcomingClassDto> Upcoming,
    IReadOnlyList<UnpaidMemberDto> UnpaidMembers);

public record CsvFile(byte[] Content, string FileName);

public interface IReportService
{
    Task<DashboardDto> DashboardAsync(CancellationToken ct = default);

    /// <summary>Approved and pending payments, optionally limited to a transfer-date range.</summary>
    Task<CsvFile> PaymentsCsvAsync(DateOnly? from, DateOnly? to, CancellationToken ct = default);
    Task<CsvFile> StudentsCsvAsync(CancellationToken ct = default);
    Task<CsvFile> AttendanceCsvAsync(DateOnly? from, DateOnly? to, CancellationToken ct = default);
    Task<CsvFile> GradesCsvAsync(CancellationToken ct = default);
}

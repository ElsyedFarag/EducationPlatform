using EducationPlatform.Application.Assignments;
using EducationPlatform.Application.Payments;
using EducationPlatform.Application.Quizzes;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Portal;

public record ChildSummaryDto(
    Guid StudentId, string FullName, string? GradeName, string? AcademicYearName, AccountStatus Status,
    int CoursesCount, decimal? AttendanceRatePercent, StudentClassDto? NextClass);

public record ChildDetailDto(
    Guid StudentId, AccountStatus Status, PortalProfileDto Profile,
    IReadOnlyList<PortalCourseDto> Courses, IReadOnlyList<StudentClassDto> Classes, MyAttendanceDto Attendance,
    IReadOnlyList<StudentAssignmentListItemDto> Assignments, IReadOnlyList<StudentPaymentDto> Payments,
    IReadOnlyList<StudentQuizListItemDto> Quizzes);

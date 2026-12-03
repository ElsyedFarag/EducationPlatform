using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Payments;

public record PaymentDto(
    Guid Id, Guid StudentId, string StudentName,
    Guid? GroupId, string? GroupName, Guid? CourseId, string? CourseTitle, string? PeriodMonth,
    decimal Amount, DateOnly TransferDate, string? ReferenceNumber, string? Note,
    PaymentStatus Status, string? ReceiptFileName, bool IsManual,
    DateTimeOffset CreatedAt, DateTimeOffset? ReviewedAt, string? RejectionReason);

public record RejectPaymentRequest(string Reason);

/// The teacher records a payment received outside the platform (cash / direct): approved immediately, no receipt needed.
public record ManualPaymentRequest(
    Guid StudentId, Guid? GroupId, Guid? CourseId, string? PeriodMonth,
    decimal Amount, DateOnly TransferDate, string? Note);

public record PaymentSummaryDto(int PendingCount, decimal ApprovedThisMonth);

public record GroupPaymentRowDto(Guid StudentId, string StudentName, PaymentCoverage Coverage, decimal PaidAmount);
public record GroupPaymentReportDto(
    Guid GroupId, string GroupName, string Month, decimal Price,
    int PaidCount, int PendingCount, int UnpaidCount, IReadOnlyList<GroupPaymentRowDto> Rows);

// ---------- student (also shown read-only to parents) ----------
public record StudentPaymentDto(
    Guid Id, Guid? GroupId, string? GroupName, Guid? CourseId, string? CourseTitle, string? PeriodMonth,
    decimal Amount, DateOnly TransferDate, string? ReferenceNumber, string? Note,
    PaymentStatus Status, string? ReceiptFileName, DateTimeOffset CreatedAt, DateTimeOffset? ReviewedAt, string? RejectionReason);

public record PayableGroupDto(Guid Id, string Name, string SubjectName, decimal Price);
public record PayableCourseDto(Guid Id, string Title);
public record PaymentTargetsDto(IReadOnlyList<PayableGroupDto> Groups, IReadOnlyList<PayableCourseDto> Courses);

public record SubmitPaymentRequest(
    Guid? GroupId, Guid? CourseId, string? PeriodMonth,
    decimal Amount, DateOnly TransferDate, string? ReferenceNumber, string? Note);

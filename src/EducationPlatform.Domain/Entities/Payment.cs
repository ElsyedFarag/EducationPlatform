using EducationPlatform.Domain.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Domain.Entities;

/// A manual (bank transfer / cash) payment. Targets exactly one of: a group for a given month, or a course.
public class Payment : BaseEntity
{
    public Guid StudentId { get; set; }
    public Student Student { get; set; } = default!;

    public Guid? GroupId { get; set; }
    public Group? Group { get; set; }

    public Guid? CourseId { get; set; }
    public Course? Course { get; set; }

    /// "yyyy-MM" — the month a group payment covers. Null for course payments.
    public string? PeriodMonth { get; set; }

    public decimal Amount { get; set; }
    public DateOnly TransferDate { get; set; }
    public string? ReferenceNumber { get; set; }
    public string? Note { get; set; }

    // Receipt (optional only for payments the teacher records manually)
    public string? ReceiptFileName { get; set; }
    public string? ReceiptStoredName { get; set; }
    public string? ReceiptContentType { get; set; }
    public long? ReceiptSizeBytes { get; set; }

    public PaymentStatus Status { get; set; } = PaymentStatus.Pending;
    public bool IsManual { get; set; }            // recorded by the teacher, approved immediately

    public DateTimeOffset? ReviewedAt { get; set; }
    public Guid? ReviewedByUserId { get; set; }
    public string? RejectionReason { get; set; }

    /// Concurrency token: two reviewers (or a double click) can't both approve/reject the same payment.
    public byte[] RowVersion { get; set; } = default!;
}

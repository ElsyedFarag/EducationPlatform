using EducationPlatform.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class PaymentConfiguration : IEntityTypeConfiguration<Payment>
{
    public void Configure(EntityTypeBuilder<Payment> b)
    {
        b.ToTable("Payments", t => t.HasCheckConstraint("CK_Payments_Target",
            "([GroupId] IS NOT NULL AND [CourseId] IS NULL AND [PeriodMonth] IS NOT NULL) OR ([GroupId] IS NULL AND [CourseId] IS NOT NULL)"));

        b.Property(x => x.PeriodMonth).HasMaxLength(7);
        b.Property(x => x.Amount).HasPrecision(10, 2);
        b.Property(x => x.ReferenceNumber).HasMaxLength(100);
        b.Property(x => x.Note).HasMaxLength(500);
        b.Property(x => x.RejectionReason).HasMaxLength(500);
        b.Property(x => x.ReceiptFileName).HasMaxLength(255);
        b.Property(x => x.ReceiptStoredName).HasMaxLength(64);
        b.Property(x => x.ReceiptContentType).HasMaxLength(100);
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.RowVersion).IsRowVersion();

        b.HasIndex(x => x.ReceiptStoredName).IsUnique().HasFilter("[ReceiptStoredName] IS NOT NULL");
        b.HasIndex(x => new { x.Status, x.CreatedAt });
        b.HasIndex(x => x.StudentId);

        // One live (pending or approved) payment per student per target: a rejected one can be re-submitted.
        b.HasIndex(x => new { x.StudentId, x.GroupId, x.PeriodMonth }).IsUnique()
            .HasFilter("[GroupId] IS NOT NULL AND [Status] <> 'Rejected'");
        b.HasIndex(x => new { x.StudentId, x.CourseId }).IsUnique()
            .HasFilter("[CourseId] IS NOT NULL AND [Status] <> 'Rejected'");

        // Financial records are never wiped by a cascade.
        b.HasOne(x => x.Student).WithMany().HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Group).WithMany().HasForeignKey(x => x.GroupId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Course).WithMany().HasForeignKey(x => x.CourseId).OnDelete(DeleteBehavior.Restrict);
    }
}

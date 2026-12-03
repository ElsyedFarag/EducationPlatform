using EducationPlatform.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class AssignmentConfiguration : IEntityTypeConfiguration<Assignment>
{
    public void Configure(EntityTypeBuilder<Assignment> b)
    {
        b.ToTable("Assignments", t => t.HasCheckConstraint("CK_Assignments_OneTarget",
            "([GroupId] IS NOT NULL AND [CourseId] IS NULL) OR ([GroupId] IS NULL AND [CourseId] IS NOT NULL)"));
        b.Property(x => x.Title).HasMaxLength(200).IsRequired();
        b.Property(x => x.Description).HasMaxLength(4000);
        b.Property(x => x.MaxScore).HasPrecision(7, 2);
        b.HasIndex(x => x.GroupId);
        b.HasIndex(x => x.CourseId);
        b.HasIndex(x => x.DueAt);

        // Assignments hold grades: deleting a group/course must not silently wipe them.
        b.HasOne(x => x.Group).WithMany().HasForeignKey(x => x.GroupId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Course).WithMany().HasForeignKey(x => x.CourseId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class AssignmentAttachmentConfiguration : IEntityTypeConfiguration<AssignmentAttachment>
{
    public void Configure(EntityTypeBuilder<AssignmentAttachment> b)
    {
        b.ToTable("AssignmentAttachments");
        b.Property(x => x.FileName).HasMaxLength(255).IsRequired();
        b.Property(x => x.StoredName).HasMaxLength(64).IsRequired();
        b.Property(x => x.ContentType).HasMaxLength(100).IsRequired();
        b.HasIndex(x => x.StoredName).IsUnique();
        b.HasIndex(x => x.AssignmentId);
        b.HasOne(x => x.Assignment).WithMany(a => a.Attachments).HasForeignKey(x => x.AssignmentId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class SubmissionConfiguration : IEntityTypeConfiguration<Submission>
{
    public void Configure(EntityTypeBuilder<Submission> b)
    {
        b.ToTable("Submissions");
        b.Property(x => x.TextAnswer).HasMaxLength(10000);
        b.Property(x => x.Feedback).HasMaxLength(4000);
        b.Property(x => x.Score).HasPrecision(7, 2);
        b.HasIndex(x => new { x.AssignmentId, x.StudentId }).IsUnique();
        b.HasIndex(x => x.StudentId);
        b.HasOne(x => x.Assignment).WithMany(a => a.Submissions).HasForeignKey(x => x.AssignmentId).OnDelete(DeleteBehavior.Cascade);
        // Student -> Submission: NoAction avoids multiple cascade paths in SQL Server.
        b.HasOne(x => x.Student).WithMany().HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class SubmissionFileConfiguration : IEntityTypeConfiguration<SubmissionFile>
{
    public void Configure(EntityTypeBuilder<SubmissionFile> b)
    {
        b.ToTable("SubmissionFiles");
        b.Property(x => x.FileName).HasMaxLength(255).IsRequired();
        b.Property(x => x.StoredName).HasMaxLength(64).IsRequired();
        b.Property(x => x.ContentType).HasMaxLength(100).IsRequired();
        b.HasIndex(x => x.StoredName).IsUnique();
        b.HasIndex(x => x.SubmissionId);
        b.HasOne(x => x.Submission).WithMany(s => s.Files).HasForeignKey(x => x.SubmissionId).OnDelete(DeleteBehavior.Cascade);
    }
}

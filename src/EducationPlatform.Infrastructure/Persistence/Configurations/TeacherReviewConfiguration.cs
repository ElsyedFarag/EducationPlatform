using EducationPlatform.Domain.Entities;
using EducationPlatform.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class TeacherReviewConfiguration : IEntityTypeConfiguration<TeacherReview>
{
    public void Configure(EntityTypeBuilder<TeacherReview> b)
    {
        b.ToTable("TeacherReviews", t => t.HasCheckConstraint("CK_TeacherReviews_Rating", "[Rating] BETWEEN 1 AND 5"));
        b.Property(x => x.AuthorRole).HasMaxLength(10).IsRequired();
        b.Property(x => x.DisplayName).HasMaxLength(100).IsRequired();
        b.Property(x => x.Comment).HasMaxLength(600);
        b.Property(x => x.TeacherReply).HasMaxLength(500);
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(10);
        b.HasIndex(x => x.UserId).IsUnique();
        b.HasIndex(x => new { x.Status, x.CreatedAt });
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
    }
}

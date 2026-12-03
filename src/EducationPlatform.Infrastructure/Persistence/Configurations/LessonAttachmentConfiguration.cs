using EducationPlatform.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class LessonAttachmentConfiguration : IEntityTypeConfiguration<LessonAttachment>
{
    public void Configure(EntityTypeBuilder<LessonAttachment> b)
    {
        b.ToTable("LessonAttachments");
        b.Property(x => x.FileName).HasMaxLength(255).IsRequired();
        b.Property(x => x.StoredName).HasMaxLength(64).IsRequired();
        b.Property(x => x.ContentType).HasMaxLength(100).IsRequired();
        b.HasIndex(x => x.StoredName).IsUnique();
        b.HasIndex(x => x.LessonId);
        b.HasOne(x => x.Lesson).WithMany(l => l.Attachments).HasForeignKey(x => x.LessonId).OnDelete(DeleteBehavior.Cascade);
    }
}

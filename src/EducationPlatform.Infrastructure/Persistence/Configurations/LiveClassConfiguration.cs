using EducationPlatform.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class LiveClassConfiguration : IEntityTypeConfiguration<LiveClass>
{
    public void Configure(EntityTypeBuilder<LiveClass> b)
    {
        b.ToTable("LiveClasses");
        b.Property(x => x.Title).HasMaxLength(200);
        b.Property(x => x.MeetingUrl).HasMaxLength(1000);
        b.Property(x => x.Location).HasMaxLength(300);
        b.Property(x => x.Notes).HasMaxLength(2000);
        b.Property(x => x.RecordingUrl).HasMaxLength(1000);
        b.Property(x => x.CheckInCode).HasMaxLength(6);
        b.Property(x => x.Mode).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
        b.HasIndex(x => x.StartsAt);
        b.HasIndex(x => x.GroupId);

        b.HasOne(x => x.Subject).WithMany().HasForeignKey(x => x.SubjectId).OnDelete(DeleteBehavior.Restrict);
        // Deleting a group keeps the class history (and its attendance) with no group.
        b.HasOne(x => x.Group).WithMany().HasForeignKey(x => x.GroupId).OnDelete(DeleteBehavior.SetNull);
    }
}

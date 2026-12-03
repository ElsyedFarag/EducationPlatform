using EducationPlatform.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class HonorAwardConfiguration : IEntityTypeConfiguration<HonorAward>
{
    public void Configure(EntityTypeBuilder<HonorAward> b)
    {
        b.ToTable("HonorAwards");
        b.Property(x => x.Category).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.Title).HasMaxLength(200).IsRequired();
        b.HasOne(x => x.Student).WithMany().HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(x => new { x.IsPublished, x.AwardedOn });
        b.HasIndex(x => x.StudentId);
    }
}

using EducationPlatform.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class GradeConfiguration : IEntityTypeConfiguration<Grade>
{
    public void Configure(EntityTypeBuilder<Grade> b)
    {
        b.ToTable("Grades");
        b.Property(x => x.Name).HasMaxLength(100).IsRequired();
        b.Property(x => x.Stage).HasMaxLength(100);
        b.HasIndex(x => x.Name).IsUnique();
    }
}

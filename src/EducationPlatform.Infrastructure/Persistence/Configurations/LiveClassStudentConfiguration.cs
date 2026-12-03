using EducationPlatform.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class LiveClassStudentConfiguration : IEntityTypeConfiguration<LiveClassStudent>
{
    public void Configure(EntityTypeBuilder<LiveClassStudent> b)
    {
        b.ToTable("LiveClassStudents");
        b.HasKey(x => new { x.LiveClassId, x.StudentId }); // no duplicates
        b.HasOne(x => x.LiveClass).WithMany(c => c.Students).HasForeignKey(x => x.LiveClassId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Student).WithMany().HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(x => x.StudentId);
    }
}

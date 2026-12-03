using EducationPlatform.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class ParentStudentConfiguration : IEntityTypeConfiguration<ParentStudent>
{
    public void Configure(EntityTypeBuilder<ParentStudent> b)
    {
        b.ToTable("ParentStudents");
        // Composite key = the same parent can't be linked to the same student twice.
        b.HasKey(x => new { x.ParentId, x.StudentId });

        b.HasOne(x => x.Parent).WithMany(p => p.Students)
            .HasForeignKey(x => x.ParentId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Student).WithMany(s => s.Parents)
            .HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Cascade);
    }
}

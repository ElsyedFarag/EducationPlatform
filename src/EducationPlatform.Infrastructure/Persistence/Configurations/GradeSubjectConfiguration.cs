using EducationPlatform.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class GradeSubjectConfiguration : IEntityTypeConfiguration<GradeSubject>
{
    public void Configure(EntityTypeBuilder<GradeSubject> b)
    {
        b.ToTable("GradeSubjects");
        b.HasKey(x => new { x.GradeId, x.SubjectId }); // a subject can't be linked twice to the same grade

        b.HasOne(x => x.Grade).WithMany(g => g.Subjects)
            .HasForeignKey(x => x.GradeId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Subject).WithMany(s => s.Grades)
            .HasForeignKey(x => x.SubjectId).OnDelete(DeleteBehavior.Cascade);
    }
}

using EducationPlatform.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class BankQuestionConfiguration : IEntityTypeConfiguration<BankQuestion>
{
    public void Configure(EntityTypeBuilder<BankQuestion> b)
    {
        b.ToTable("BankQuestions");
        b.Property(x => x.Text).HasMaxLength(1000).IsRequired();
        b.Property(x => x.Points).HasPrecision(6, 2);
        b.Property(x => x.Type).HasConversion<string>().HasMaxLength(20);
        b.HasIndex(x => x.SubjectId);
        b.HasOne(x => x.Subject).WithMany().HasForeignKey(x => x.SubjectId).OnDelete(DeleteBehavior.SetNull);
    }
}

public class BankOptionConfiguration : IEntityTypeConfiguration<BankOption>
{
    public void Configure(EntityTypeBuilder<BankOption> b)
    {
        b.ToTable("BankOptions");
        b.Property(x => x.Text).HasMaxLength(300).IsRequired();
        b.HasIndex(x => x.QuestionId);
        b.HasOne(x => x.Question).WithMany(q => q.Options).HasForeignKey(x => x.QuestionId).OnDelete(DeleteBehavior.Cascade);
    }
}

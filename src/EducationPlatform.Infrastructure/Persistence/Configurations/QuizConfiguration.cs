using EducationPlatform.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class QuizConfiguration : IEntityTypeConfiguration<Quiz>
{
    public void Configure(EntityTypeBuilder<Quiz> b)
    {
        b.ToTable("Quizzes", t =>
        {
            // A group, a course, or neither (= hand-picked students in QuizStudents).
            t.HasCheckConstraint("CK_Quizzes_OneTarget", "[GroupId] IS NULL OR [CourseId] IS NULL");
            t.HasCheckConstraint("CK_Quizzes_Attempts", "[MaxAttempts] BETWEEN 1 AND 10");
        });
        b.Property(x => x.Title).HasMaxLength(200).IsRequired();
        b.Property(x => x.Description).HasMaxLength(2000);
        b.HasIndex(x => x.GroupId);
        b.HasIndex(x => x.CourseId);
        b.HasOne(x => x.Group).WithMany().HasForeignKey(x => x.GroupId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Course).WithMany().HasForeignKey(x => x.CourseId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => x.LiveClassId);
        // Deleting the class keeps the quiz, just unlinked.
        b.HasOne(x => x.LiveClass).WithMany().HasForeignKey(x => x.LiveClassId).OnDelete(DeleteBehavior.SetNull);
    }
}

public class QuizStudentConfiguration : IEntityTypeConfiguration<QuizStudent>
{
    public void Configure(EntityTypeBuilder<QuizStudent> b)
    {
        b.ToTable("QuizStudents");
        b.HasKey(x => new { x.QuizId, x.StudentId });
        b.HasIndex(x => x.StudentId);
        b.HasOne(x => x.Quiz).WithMany(q => q.Students).HasForeignKey(x => x.QuizId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Student).WithMany().HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class QuizQuestionConfiguration : IEntityTypeConfiguration<QuizQuestion>
{
    public void Configure(EntityTypeBuilder<QuizQuestion> b)
    {
        b.ToTable("QuizQuestions");
        b.Property(x => x.Text).HasMaxLength(1000).IsRequired();
        b.Property(x => x.Points).HasPrecision(6, 2);
        b.Property(x => x.Type).HasConversion<string>().HasMaxLength(20);
        b.HasIndex(x => x.QuizId);
        b.HasOne(x => x.Quiz).WithMany(q => q.Questions).HasForeignKey(x => x.QuizId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class QuizOptionConfiguration : IEntityTypeConfiguration<QuizOption>
{
    public void Configure(EntityTypeBuilder<QuizOption> b)
    {
        b.ToTable("QuizOptions");
        b.Property(x => x.Text).HasMaxLength(300).IsRequired();
        b.HasIndex(x => x.QuestionId);
        b.HasOne(x => x.Question).WithMany(q => q.Options).HasForeignKey(x => x.QuestionId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class QuizAttemptConfiguration : IEntityTypeConfiguration<QuizAttempt>
{
    public void Configure(EntityTypeBuilder<QuizAttempt> b)
    {
        b.ToTable("QuizAttempts");
        b.Property(x => x.Score).HasPrecision(7, 2);
        b.Property(x => x.MaxScore).HasPrecision(7, 2);
        b.HasIndex(x => new { x.QuizId, x.StudentId, x.AttemptNumber }).IsUnique();
        b.HasIndex(x => x.StudentId);
        b.HasOne(x => x.Quiz).WithMany(q => q.Attempts).HasForeignKey(x => x.QuizId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Student).WithMany().HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class QuizAnswerConfiguration : IEntityTypeConfiguration<QuizAnswer>
{
    public void Configure(EntityTypeBuilder<QuizAnswer> b)
    {
        b.ToTable("QuizAnswers");
        b.HasKey(x => new { x.AttemptId, x.QuestionId });
        b.Property(x => x.TextAnswer).HasMaxLength(5000);
        b.Property(x => x.AwardedPoints).HasPrecision(6, 2);
        b.Property(x => x.Feedback).HasMaxLength(2000);
        b.HasOne(x => x.Attempt).WithMany(a => a.Answers).HasForeignKey(x => x.AttemptId).OnDelete(DeleteBehavior.Cascade);
        // NoAction on the other two avoids multiple cascade paths in SQL Server.
        b.HasOne(x => x.Question).WithMany().HasForeignKey(x => x.QuestionId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.SelectedOption).WithMany().HasForeignKey(x => x.SelectedOptionId).OnDelete(DeleteBehavior.Restrict);
    }
}

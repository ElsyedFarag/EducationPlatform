using EducationPlatform.Domain.Common;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Domain.Entities;

/// A reusable question kept in the teacher's bank. Adding it to a quiz COPIES it, so editing or deleting a bank question
/// never changes quizzes (or student results) that already used it.
public class BankQuestion : BaseEntity
{
    public string Text { get; set; } = default!;
    public QuestionType Type { get; set; }
    public decimal Points { get; set; } = 1;

    public Guid? SubjectId { get; set; }
    public Subject? Subject { get; set; }

    public ICollection<BankOption> Options { get; set; } = new List<BankOption>();
}

public class BankOption : BaseEntity
{
    public Guid QuestionId { get; set; }
    public BankQuestion Question { get; set; } = default!;

    public string Text { get; set; } = default!;
    public bool IsCorrect { get; set; }
    public int SortOrder { get; set; }
}

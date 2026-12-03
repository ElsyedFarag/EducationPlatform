using System.ComponentModel.DataAnnotations;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Application.Quizzes;

public record BankQuestionDto(
    Guid Id, string Text, QuestionType Type, decimal Points, Guid? SubjectId, string? SubjectName,
    IReadOnlyList<QuizOptionDto> Options);

public class BankQuestionRequest
{
    [Required, StringLength(1000)] public string Text { get; set; } = "";
    public QuestionType Type { get; set; }
    public decimal Points { get; set; } = 1;
    public Guid? SubjectId { get; set; }
    public List<OptionRequest> Options { get; set; } = new();
}

public class AddFromBankRequest
{
    [Required, MinLength(1), MaxLength(100)] public List<Guid> QuestionIds { get; set; } = new();
}

public class SaveToBankRequest
{
    public Guid? SubjectId { get; set; }
}

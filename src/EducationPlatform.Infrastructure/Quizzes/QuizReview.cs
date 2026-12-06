using EducationPlatform.Application.Quizzes;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Infrastructure.Quizzes;

public static class QuizReview
{
    /// Points earned on one question; null = an essay answer waiting for the teacher.
    public static decimal? Earned(QuizQuestion q, QuizAnswer? a)
    {
        if (a is null) return 0m;
        if (q.Type == QuestionType.Essay)
            return string.IsNullOrWhiteSpace(a.TextAnswer) ? 0m : a.AwardedPoints;
        return a.SelectedOptionId is not null && q.Options.Any(o => o.Id == a.SelectedOptionId && o.IsCorrect) ? q.Points : 0m;
    }

    /// Sets Score / PendingReview from the answers: the score stays null until every essay answer is graded.
    public static void Score(QuizAttempt a, IEnumerable<QuizQuestion> questions)
    {
        var answers = a.Answers.ToDictionary(x => x.QuestionId);
        var earned = questions.Select(q => Earned(q, answers.GetValueOrDefault(q.Id))).ToList();
        a.PendingReview = earned.Any(e => e is null);
        a.Score = a.PendingReview ? null : earned.Sum(e => e!.Value);
    }

    /// Questions must include their Options; the attempt must include its Answers.
    /// showAnswers: the full review (the teacher always gets it). Otherwise only the essay items, which carry no
    /// answer key, so the student can read the teacher's feedback.
    public static AttemptResultDto Build(QuizAttempt a, IEnumerable<QuizQuestion> questions, bool showAnswers)
    {
        var answers = a.Answers.ToDictionary(x => x.QuestionId);
        var items = questions.OrderBy(q => q.SortOrder)
            .Where(q => showAnswers || q.Type == QuestionType.Essay)
            .Select(q =>
            {
                var ans = answers.GetValueOrDefault(q.Id);
                var opts = q.Options.OrderBy(o => o.SortOrder).Select(o => new QuizOptionDto(o.Id, o.Text, o.IsCorrect)).ToList();
                return new ReviewItemDto(q.Id, q.Text, q.Type, q.Points, a.TimedOut ? 0m : Earned(q, ans), ans?.SelectedOptionId,
                    opts, ans?.TextAnswer, ans?.Feedback);
            }).ToList();

        return new AttemptResultDto(a.Id, a.AttemptNumber, a.StartedAt, a.SubmittedAt, a.Score, a.MaxScore, a.TimedOut,
            a.PendingReview, items.Count == 0 && !showAnswers ? null : items);
    }
}

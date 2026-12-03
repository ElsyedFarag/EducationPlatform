using EducationPlatform.Application.Quizzes;
using EducationPlatform.Domain.Entities;

namespace EducationPlatform.Infrastructure.Quizzes;

public static class QuizReview
{
    /// Questions must include their Options; the attempt must include its Answers.
    public static AttemptResultDto Build(QuizAttempt a, IEnumerable<QuizQuestion> questions, bool includeItems)
    {
        IReadOnlyList<ReviewItemDto>? items = null;
        if (includeItems)
        {
            var answers = a.Answers.ToDictionary(x => x.QuestionId, x => x.SelectedOptionId);
            items = questions.OrderBy(q => q.SortOrder).Select(q =>
            {
                answers.TryGetValue(q.Id, out var selected);
                var opts = q.Options.OrderBy(o => o.SortOrder).ToList();
                var earned = selected is not null && opts.Any(o => o.Id == selected && o.IsCorrect) ? q.Points : 0m;
                return new ReviewItemDto(q.Id, q.Text, q.Points, earned, selected,
                    opts.Select(o => new QuizOptionDto(o.Id, o.Text, o.IsCorrect)).ToList());
            }).ToList();
        }

        return new AttemptResultDto(a.Id, a.AttemptNumber, a.StartedAt, a.SubmittedAt, a.Score, a.MaxScore, a.TimedOut, items);
    }
}

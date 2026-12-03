using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;

namespace EducationPlatform.Infrastructure.Assignments;

public static class SubmissionStatusHelper
{
    public static AssignmentSubmissionStatus Of(Submission? s) =>
        s is null ? AssignmentSubmissionStatus.Assigned
        : s.GradedAt is not null ? AssignmentSubmissionStatus.Graded
        : s.IsLate ? AssignmentSubmissionStatus.Late
        : AssignmentSubmissionStatus.Submitted;
}

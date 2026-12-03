namespace EducationPlatform.Domain.Enums;

/// Derived per student (not stored).
public enum QuizStudentState
{
    Upcoming,    // not open yet
    Open,        // can start (or start another attempt)
    InProgress,  // an attempt is running
    Done,        // no attempts left (or closed after attempting)
    Closed       // closed and never attempted
}

namespace EducationPlatform.Domain.Enums;

public enum LessonType
{
    Video,        // recorded video, referenced by an external link (no video engine in v1)
    Pdf,
    File,
    ExternalLink,
    Text,
    Mixed
}

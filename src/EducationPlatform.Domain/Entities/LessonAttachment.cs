using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

public class LessonAttachment : BaseEntity
{
    public Guid LessonId { get; set; }
    public Lesson Lesson { get; set; } = default!;

    public string FileName { get; set; } = default!;    // original name, for display / download
    public string StoredName { get; set; } = default!;  // generated name on disk (never the user's)
    public string ContentType { get; set; } = default!;
    public long SizeBytes { get; set; }
    public bool AllowDownload { get; set; } = true;     // whether students may download it
}

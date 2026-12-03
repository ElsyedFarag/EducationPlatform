using EducationPlatform.Domain.Common;

namespace EducationPlatform.Domain.Entities;

/// One message in the private conversation between the teacher and one student or parent.
/// The conversation is identified by the student's / parent's user id (there is only one teacher).
public class ChatMessage : BaseEntity
{
    public Guid ThreadUserId { get; set; }
    public Guid SenderUserId { get; set; }
    public string Body { get; set; } = default!;
    /// When the other side opened it. Null = unread.
    public DateTimeOffset? ReadAt { get; set; }
}

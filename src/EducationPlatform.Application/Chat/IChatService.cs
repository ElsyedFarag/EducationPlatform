using System.ComponentModel.DataAnnotations;
using EducationPlatform.Application.Common;

namespace EducationPlatform.Application.Chat;

public record ChatMessageDto(Guid Id, bool Mine, string Body, DateTimeOffset CreatedAt, bool Read);

public record ChatThreadDto(Guid UserId, string Name, string Role, string? LastMessage, DateTimeOffset? LastAt, int Unread);

public class SendMessageRequest
{
    [Required, StringLength(2000, MinimumLength = 1)] public string Body { get; set; } = default!;
}

/// <summary>
/// Teacher ↔ student / parent messaging. A thread belongs to the student (or parent) user; the teacher is the other side.
/// </summary>
public interface IChatService
{
    // ----- the student's / parent's own thread -----
    Task<IReadOnlyList<ChatMessageDto>> MyMessagesAsync(Guid userId, CancellationToken ct = default);
    Task<ServiceResult<ChatMessageDto>> SendFromUserAsync(Guid userId, string body, CancellationToken ct = default);
    Task MarkMineReadAsync(Guid userId, CancellationToken ct = default);
    Task<int> MyUnreadAsync(Guid userId, CancellationToken ct = default);

    // ----- teacher side -----
    Task<IReadOnlyList<ChatThreadDto>> ThreadsAsync(string? search, CancellationToken ct = default);
    Task<ServiceResult<IReadOnlyList<ChatMessageDto>>> ThreadMessagesAsync(Guid threadUserId, CancellationToken ct = default);
    Task<ServiceResult<ChatMessageDto>> SendFromTeacherAsync(Guid teacherId, Guid threadUserId, string body, CancellationToken ct = default);
    Task MarkThreadReadAsync(Guid threadUserId, CancellationToken ct = default);
    Task<int> TeacherUnreadAsync(CancellationToken ct = default);
}

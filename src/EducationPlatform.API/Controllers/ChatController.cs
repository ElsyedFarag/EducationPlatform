using EducationPlatform.API.Auth;
using EducationPlatform.Application.Chat;
using EducationPlatform.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace EducationPlatform.API.Controllers;

/// Teacher ↔ student / parent messaging.
[Route("api/chat")]
public class ChatController : ResultControllerBase
{
    private readonly IChatService _svc;
    public ChatController(IChatService svc) => _svc = svc;

    // ---------- the student's or parent's own conversation with the teacher ----------

    [HttpGet("me/messages"), Authorize(Roles = $"{Roles.Student},{Roles.Parent}")]
    public async Task<IActionResult> MyMessages(CancellationToken ct) => Ok(await _svc.MyMessagesAsync(CurrentUserId, ct));

    [HttpPost("me/messages"), Authorize(Roles = $"{Roles.Student},{Roles.Parent}"), EnableRateLimiting("chat")]
    public async Task<IActionResult> Send(SendMessageRequest req, CancellationToken ct) =>
        Respond(await _svc.SendFromUserAsync(CurrentUserId, req.Body, ct));

    [HttpPost("me/read"), Authorize(Roles = $"{Roles.Student},{Roles.Parent}")]
    public async Task<IActionResult> MarkMineRead(CancellationToken ct)
    {
        await _svc.MarkMineReadAsync(CurrentUserId, ct);
        return NoContent();
    }

    [HttpGet("me/unread"), Authorize(Roles = $"{Roles.Student},{Roles.Parent}")]
    public async Task<IActionResult> MyUnread(CancellationToken ct) => Ok(new { count = await _svc.MyUnreadAsync(CurrentUserId, ct) });

    // ---------- teacher ----------

    [HttpGet("threads"), Authorize(Policy = Policies.TeacherOnly)]
    public async Task<IActionResult> Threads([FromQuery] string? search, CancellationToken ct) => Ok(await _svc.ThreadsAsync(search, ct));

    [HttpGet("threads/{userId:guid}/messages"), Authorize(Policy = Policies.TeacherOnly)]
    public async Task<IActionResult> ThreadMessages(Guid userId, CancellationToken ct) => Respond(await _svc.ThreadMessagesAsync(userId, ct));

    [HttpPost("threads/{userId:guid}/messages"), Authorize(Policy = Policies.TeacherOnly), EnableRateLimiting("chat")]
    public async Task<IActionResult> SendToThread(Guid userId, SendMessageRequest req, CancellationToken ct) =>
        Respond(await _svc.SendFromTeacherAsync(CurrentUserId, userId, req.Body, ct));

    [HttpPost("threads/{userId:guid}/read"), Authorize(Policy = Policies.TeacherOnly)]
    public async Task<IActionResult> MarkThreadRead(Guid userId, CancellationToken ct)
    {
        await _svc.MarkThreadReadAsync(userId, ct);
        return NoContent();
    }

    [HttpGet("unread"), Authorize(Policy = Policies.TeacherOnly)]
    public async Task<IActionResult> TeacherUnread(CancellationToken ct) => Ok(new { count = await _svc.TeacherUnreadAsync(ct) });
}

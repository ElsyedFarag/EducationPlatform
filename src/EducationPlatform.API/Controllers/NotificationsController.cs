using EducationPlatform.Application.Notifications;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

/// Every endpoint is scoped to the calling user; ids are never trusted from the client.
[Route("api/notifications")]
[Authorize]
public class NotificationsController : ResultControllerBase
{
    private readonly INotificationService _svc;
    public NotificationsController(INotificationService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] bool unreadOnly = false, [FromQuery] int limit = 50, CancellationToken ct = default) =>
        Ok(await _svc.ListAsync(CurrentUserId, unreadOnly, limit, ct));

    [HttpGet("unread-count")]
    public async Task<IActionResult> UnreadCount(CancellationToken ct) =>
        Ok(new UnreadCountDto(await _svc.UnreadCountAsync(CurrentUserId, ct)));

    [HttpPost("{id:guid}/read")]
    public async Task<IActionResult> MarkRead(Guid id, CancellationToken ct) => Respond(await _svc.MarkReadAsync(CurrentUserId, id, ct));

    [HttpPost("read-all")]
    public async Task<IActionResult> MarkAllRead(CancellationToken ct) => Respond(await _svc.MarkAllReadAsync(CurrentUserId, ct));
}

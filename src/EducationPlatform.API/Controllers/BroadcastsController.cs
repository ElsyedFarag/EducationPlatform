using EducationPlatform.API.Auth;
using EducationPlatform.Application.Notifications;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/broadcasts")]
[Authorize(Policy = Policies.TeacherOnly)]
public class BroadcastsController : ResultControllerBase
{
    private readonly IBroadcastService _svc;
    public BroadcastsController(IBroadcastService svc) => _svc = svc;

    [HttpPost("preview")]
    public async Task<IActionResult> Preview(BroadcastRequest req, CancellationToken ct) => Respond(await _svc.PreviewAsync(req, ct));

    [HttpPost]
    public async Task<IActionResult> Send(BroadcastRequest req, CancellationToken ct) => Respond(await _svc.SendAsync(req, ct));
}

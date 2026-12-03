using EducationPlatform.API.Auth;
using EducationPlatform.Application.Portal;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

/// Read-only, except the honor-board consent switch below. The student id in the URL is
/// always checked against the parent's own links on the server.
[Route("api/parent")]
[Authorize(Policy = Policies.ParentOnly)]
public class ParentPortalController : ResultControllerBase
{
    private readonly IParentPortalService _svc;
    private readonly EducationPlatform.Application.Honor.IHonorService _honor;
    public ParentPortalController(IParentPortalService svc, EducationPlatform.Application.Honor.IHonorService honor) { _svc = svc; _honor = honor; }

    [HttpGet("children")]
    public async Task<IActionResult> Children(CancellationToken ct) => Respond(await _svc.ListChildrenAsync(CurrentUserId, ct));

    [HttpGet("children/{studentId:guid}")]
    public async Task<IActionResult> Child(Guid studentId, CancellationToken ct) =>
        Respond(await _svc.GetChildAsync(CurrentUserId, studentId, ct));

    /// The parent allows (or stops) the child's first name and picture on the public honor board.
    [HttpPut("children/{studentId:guid}/showcase")]
    public async Task<IActionResult> Showcase(Guid studentId, EducationPlatform.Application.Honor.ConsentRequest req, CancellationToken ct) =>
        Respond(await _honor.SetChildConsentAsync(CurrentUserId, studentId, req.Allow, ct));

    [HttpGet("children/{studentId:guid}/showcase")]
    public async Task<IActionResult> GetShowcase(Guid studentId, CancellationToken ct) =>
        Respond(await _honor.GetChildConsentAsync(CurrentUserId, studentId, ct));
}

using EducationPlatform.Application.Honor;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace EducationPlatform.API.Controllers;

/// Anonymous and read-only. Only awards that are published AND whose student has consent are ever returned.
[Route("api/public/honor")]
[AllowAnonymous]
[EnableRateLimiting("public")]
public class PublicHonorController : ResultControllerBase
{
    private readonly IHonorService _svc;
    public PublicHonorController(IHonorService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] int take = 12, CancellationToken ct = default) => Ok(await _svc.ListPublicAsync(take, ct));

    [HttpGet("{id:guid}/photo")]
    public async Task<IActionResult> Photo(Guid id, CancellationToken ct)
    {
        var p = await _svc.OpenPublicPhotoAsync(id, ct);
        if (p is null) return NotFound();
        Response.Headers["Cache-Control"] = "public, max-age=3600";
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return File(p.Value.Content, p.Value.ContentType);
    }
}

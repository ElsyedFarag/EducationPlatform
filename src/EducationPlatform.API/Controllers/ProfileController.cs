using EducationPlatform.Application.Profile;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

/// The signed-in user's own profile. Open to every role; the user id always comes from the token.
[Route("api/profile")]
[Authorize]
public class ProfileController : ResultControllerBase
{
    private readonly IProfileService _svc;
    public ProfileController(IProfileService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct) => Respond(await _svc.GetAsync(CurrentUserId, ct));

    [HttpPut]
    public async Task<IActionResult> Update(UpdateMyProfileRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateAsync(CurrentUserId, req, ct));

    [HttpPost("photo"), RequestSizeLimit(4 * 1024 * 1024)]
    public async Task<IActionResult> UploadPhoto(IFormFile file, CancellationToken ct)
    {
        await using var s = file.OpenReadStream();
        return Respond(await _svc.SetPhotoAsync(CurrentUserId, s, file.Length, ct));
    }

    [HttpDelete("photo")]
    public async Task<IActionResult> RemovePhoto(CancellationToken ct) => Respond(await _svc.RemovePhotoAsync(CurrentUserId, ct));

    [HttpGet("photo")]
    public async Task<IActionResult> Photo(CancellationToken ct)
    {
        var f = await _svc.OpenPhotoAsync(CurrentUserId, ct);
        if (f is null) return NotFound();
        Response.Headers["Cache-Control"] = "private, no-store";
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return File(f.Value.Content, f.Value.ContentType);
    }
}

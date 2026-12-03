using EducationPlatform.API.Auth;
using EducationPlatform.Application.Settings;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/settings")]
[Authorize(Policy = Policies.TeacherOnly)]
public class SettingsController : ResultControllerBase
{
    private readonly ISettingsService _svc;
    public SettingsController(ISettingsService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct) => Ok(await _svc.GetAsync(ct));

    [HttpGet("profile")]
    public async Task<IActionResult> Profile(CancellationToken ct) => Ok(await _svc.GetProfileForEditAsync(ct));

    [HttpPut("profile")]
    public async Task<IActionResult> UpdateProfile(UpdateSiteProfileRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateProfileAsync(req, CurrentUserId, ct));

    [HttpPost("photo"), RequestSizeLimit(4 * 1024 * 1024)]
    public async Task<IActionResult> UploadPhoto(IFormFile file, CancellationToken ct)
    {
        await using var s = file.OpenReadStream();
        return Respond(await _svc.SetPhotoAsync(s, file.FileName, file.Length, CurrentUserId, ct));
    }

    [HttpDelete("photo")]
    public async Task<IActionResult> RemovePhoto(CancellationToken ct) => Respond(await _svc.RemovePhotoAsync(CurrentUserId, ct));

    [HttpPut]
    public async Task<IActionResult> Update(UpdatePlatformSettingsRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateAsync(req, CurrentUserId, ct));
}

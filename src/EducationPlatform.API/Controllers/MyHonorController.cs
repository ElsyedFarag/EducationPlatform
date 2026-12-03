using EducationPlatform.API.Auth;
using EducationPlatform.Application.Honor;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

/// The student's own awards and showcase consent.
[Route("api/student/honor")]
[Authorize(Policy = Policies.StudentOnly)]
public class MyHonorController : ResultControllerBase
{
    private readonly IHonorService _svc;
    public MyHonorController(IHonorService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> Mine(CancellationToken ct) => Ok(await _svc.ListMineAsync(CurrentUserId, ct));

    [HttpGet("consent")]
    public async Task<IActionResult> GetConsent(CancellationToken ct) => Respond(await _svc.GetOwnConsentAsync(CurrentUserId, ct));

    [HttpPut("consent")]
    public async Task<IActionResult> SetConsent(ConsentRequest req, CancellationToken ct) => Respond(await _svc.SetOwnConsentAsync(CurrentUserId, req.Allow, ct));
}

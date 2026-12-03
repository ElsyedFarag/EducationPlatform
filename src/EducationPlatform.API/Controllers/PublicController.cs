using EducationPlatform.Application.PublicSite;
using EducationPlatform.Application.Settings;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace EducationPlatform.API.Controllers;

/// Anonymous, read-only, and limited to courses the teacher explicitly marked Public.
[Route("api/public")]
[AllowAnonymous]
[EnableRateLimiting("public")]
public class PublicController : ResultControllerBase
{
    private readonly IPublicSiteService _svc;
    private readonly ISettingsService _settings;
    public PublicController(IPublicSiteService svc, ISettingsService settings) { _svc = svc; _settings = settings; }

    [HttpGet("site")]
    public async Task<IActionResult> Site(CancellationToken ct) => Ok(await _settings.GetPublicProfileAsync(ct));

    /// The teacher's profile photo is meant to be public (it is on the home page).
    [HttpGet("site/photo")]
    public async Task<IActionResult> Photo(CancellationToken ct)
    {
        var p = await _settings.OpenPhotoAsync(ct);
        if (p is null) return NotFound();
        Response.Headers["Cache-Control"] = "public, max-age=86400"; // the ?v= in the URL changes on every upload
        return File(p.Value.Content, p.Value.ContentType);
    }

    [HttpGet("registration-options")]
    public async Task<IActionResult> RegistrationOptions(CancellationToken ct) => Ok(await _svc.RegistrationOptionsAsync(ct));

    [HttpGet("courses")]
    public async Task<IActionResult> Courses(CancellationToken ct) => Ok(await _svc.ListCoursesAsync(ct));

    [HttpGet("courses/{id:guid}")]
    public async Task<IActionResult> Course(Guid id, CancellationToken ct) => Respond(await _svc.GetCourseAsync(id, ct));

    [HttpGet("lessons/{id:guid}")]
    public async Task<IActionResult> Lesson(Guid id, CancellationToken ct) => Respond(await _svc.GetLessonAsync(id, ct));
}

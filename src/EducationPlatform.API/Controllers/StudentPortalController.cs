using EducationPlatform.API.Auth;
using EducationPlatform.Application.Portal;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

/// The student's own view. The student id is never taken from the request: it is derived from the token.
[Route("api/student")]
[Authorize(Policy = Policies.StudentOnly)]
public class StudentPortalController : ResultControllerBase
{
    private readonly IStudentPortalService _svc;
    public StudentPortalController(IStudentPortalService svc) => _svc = svc;

    [HttpGet("profile")]
    public async Task<IActionResult> Profile(CancellationToken ct) => Respond(await _svc.GetProfileAsync(CurrentUserId, ct));

    [HttpGet("courses")]
    public async Task<IActionResult> Courses(CancellationToken ct) => Respond(await _svc.ListCoursesAsync(CurrentUserId, ct));

    [HttpGet("courses/{id:guid}")]
    public async Task<IActionResult> Course(Guid id, CancellationToken ct) => Respond(await _svc.GetCourseAsync(CurrentUserId, id, ct));

    [HttpGet("lessons/{id:guid}")]
    public async Task<IActionResult> Lesson(Guid id, CancellationToken ct) => Respond(await _svc.GetLessonAsync(CurrentUserId, id, ct));

    [HttpPost("lessons/{id:guid}/complete")]
    public async Task<IActionResult> Complete(Guid id, CancellationToken ct) =>
        Respond(await _svc.SetCompletedAsync(CurrentUserId, id, true, ct));

    [HttpDelete("lessons/{id:guid}/complete")]
    public async Task<IActionResult> Uncomplete(Guid id, CancellationToken ct) =>
        Respond(await _svc.SetCompletedAsync(CurrentUserId, id, false, ct));

    [HttpGet("attachments/{id:guid}/file")]
    public async Task<IActionResult> GetAttachment(Guid id, [FromQuery] bool download, CancellationToken ct)
    {
        var r = await _svc.OpenAttachmentAsync(CurrentUserId, id, download, ct);
        if (!r.Succeeded) return Fail(r.ErrorCode, r.Message);

        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return download
            ? base.File(r.Data!.Content, r.Data.ContentType, r.Data.FileName) // Content-Disposition: attachment
            : base.File(r.Data!.Content, r.Data.ContentType);                 // shown inline (safe types only)
    }
}

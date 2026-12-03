using EducationPlatform.API.Auth;
using EducationPlatform.Application.Portal;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/student")]
[Authorize(Policy = Policies.StudentOnly)]
public class StudentClassesController : ResultControllerBase
{
    private readonly IStudentClassService _svc;
    public StudentClassesController(IStudentClassService svc) => _svc = svc;

    [HttpGet("classes")]
    public async Task<IActionResult> List([FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to, CancellationToken ct) =>
        Respond(await _svc.ListAsync(CurrentUserId, from, to, ct));

    // The meeting URL is only returned here, and only when the join window is open (server clock).
    [HttpGet("classes/{id:guid}/join")]
    public async Task<IActionResult> Join(Guid id, CancellationToken ct) =>
        Respond(await _svc.JoinAsync(CurrentUserId, id, ct));

    // Per-user limit stops guessing the 6-digit code.
    [HttpPost("classes/{id:guid}/check-in")]
    [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting("checkin")]
    public async Task<IActionResult> CheckIn(Guid id, CheckInRequest req, CancellationToken ct) =>
        Respond(await _svc.CheckInAsync(CurrentUserId, id, req.Code, ct));

    [HttpGet("attendance")]
    public async Task<IActionResult> MyAttendance(CancellationToken ct) =>
        Respond(await _svc.MyAttendanceAsync(CurrentUserId, ct));
}

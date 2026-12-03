using EducationPlatform.API.Auth;
using EducationPlatform.Application.LiveClasses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/attendance")]
[Authorize(Policy = Policies.TeacherOnly)]
public class AttendanceController : ResultControllerBase
{
    private readonly ILiveClassService _svc;
    public AttendanceController(ILiveClassService svc) => _svc = svc;

    /// Monthly attendance report (month = yyyy-MM, Saudi time), optionally for one group.
    [HttpGet("report")]
    public async Task<IActionResult> Report([FromQuery] string month, [FromQuery] Guid? groupId, CancellationToken ct) =>
        Respond(await _svc.AttendanceReportAsync(month, groupId, ct));
}

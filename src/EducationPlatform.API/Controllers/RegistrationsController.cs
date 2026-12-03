using EducationPlatform.API.Auth;
using EducationPlatform.Application.Common;
using EducationPlatform.Application.Registrations;
using EducationPlatform.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/registrations")]
[Authorize(Policy = Policies.TeacherOnly)]
public class RegistrationsController : ApiControllerBase
{
    private readonly IRegistrationService _svc;
    public RegistrationsController(IRegistrationService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] AccountStatus? status, CancellationToken ct) =>
        Ok(await _svc.ListAsync(status, ct));

    [HttpPost("{userId:guid}/approve")]
    public async Task<IActionResult> Approve(Guid userId, CancellationToken ct) =>
        Done(await _svc.ApproveAsync(userId, CurrentUserId, ct));

    [HttpPost("{userId:guid}/reject")]
    public async Task<IActionResult> Reject(Guid userId, RejectRequest req, CancellationToken ct) =>
        Done(await _svc.RejectAsync(userId, CurrentUserId, req.Reason, ct));

    [HttpPost("{userId:guid}/suspend")]
    public async Task<IActionResult> Suspend(Guid userId, CancellationToken ct) =>
        Done(await _svc.SuspendAsync(userId, CurrentUserId, ct));

    [HttpPost("{userId:guid}/reactivate")]
    public async Task<IActionResult> Reactivate(Guid userId, CancellationToken ct) =>
        Done(await _svc.ReactivateAsync(userId, CurrentUserId, ct));

    private IActionResult Done(ServiceResult r) => r.Succeeded ? NoContent() : Fail(r.ErrorCode, r.Message);
}

using EducationPlatform.API.Auth;
using EducationPlatform.Application.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/accounts")]
[Authorize(Policy = Policies.TeacherOnly)]
public class AccountsController : ResultControllerBase
{
    private readonly IAccountService _svc;
    public AccountsController(IAccountService svc) => _svc = svc;

    [HttpPost("students/{id:guid}/reset-password")]
    public async Task<IActionResult> ResetStudent(Guid id, ResetPasswordRequest req, CancellationToken ct) =>
        Respond(await _svc.ResetStudentPasswordAsync(id, req.NewPassword, CurrentUserId, ct));

    [HttpPost("parents/{id:guid}/reset-password")]
    public async Task<IActionResult> ResetParent(Guid id, ResetPasswordRequest req, CancellationToken ct) =>
        Respond(await _svc.ResetParentPasswordAsync(id, req.NewPassword, CurrentUserId, ct));
}

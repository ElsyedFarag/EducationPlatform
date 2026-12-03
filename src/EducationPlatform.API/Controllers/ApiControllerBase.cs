using System.Security.Claims;
using EducationPlatform.Application.Common;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[ApiController]
public abstract class ApiControllerBase : ControllerBase
{
    protected Guid CurrentUserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    protected IActionResult Fail(string? code, string? message)
    {
        var status = code switch
        {
            ErrorCodes.InvalidCredentials or ErrorCodes.InvalidRefreshToken => 401,
            ErrorCodes.AccountPending or ErrorCodes.AccountRejected
                or ErrorCodes.AccountSuspended or ErrorCodes.Forbidden or ErrorCodes.EmailNotConfirmed => 403,
            ErrorCodes.EmailTaken or ErrorCodes.InvalidTransition or ErrorCodes.ScheduleConflict => 409,
            ErrorCodes.NotFound => 404,
            ErrorCodes.LockedOut => 423,
            _ => 400
        };
        return StatusCode(status, new ProblemDetails { Status = status, Title = code, Detail = message });
    }
}

using EducationPlatform.Application.Common;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

public abstract class ResultControllerBase : ApiControllerBase
{
    protected IActionResult Respond<T>(ServiceResult<T> r) => r.Succeeded ? Ok(r.Data) : Fail(r.ErrorCode, r.Message);
    protected IActionResult Respond(ServiceResult r) => r.Succeeded ? NoContent() : Fail(r.ErrorCode, r.Message);
}

using EducationPlatform.API.Auth;
using EducationPlatform.Application.People;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/parents")]
[Authorize(Policy = Policies.TeacherOnly)]
public class ParentsController : ResultControllerBase
{
    private readonly IParentService _svc;
    public ParentsController(IParentService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken ct)
    {
        // Without `page` the whole list is returned: the "link a parent" picker relies on that.
        if (page is null) return Ok(await _svc.ListAsync(ct));
        var (items, total) = await _svc.PageAsync(page.Value, pageSize ?? 20, ct);
        Response.Headers["X-Total-Count"] = total.ToString();
        return Ok(items);
    }

    [HttpPost]
    public async Task<IActionResult> Create(CreateParentRequest req, CancellationToken ct) =>
        Respond(await _svc.CreateAsync(req, CurrentUserId, ct));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, UpdateParentRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateAsync(id, req, CurrentUserId, ct));
}

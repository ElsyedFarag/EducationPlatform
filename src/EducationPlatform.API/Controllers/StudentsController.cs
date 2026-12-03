using EducationPlatform.API.Auth;
using EducationPlatform.Application.People;
using EducationPlatform.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/students")]
[Authorize(Policy = Policies.TeacherOnly)]
public class StudentsController : ResultControllerBase
{
    private readonly IStudentService _svc;
    public StudentsController(IStudentService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] string? search, [FromQuery] Guid? gradeId,
        [FromQuery] AccountStatus? status, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken ct)
    {
        // Without `page` the whole list is returned: pickers (enrol, add to group...) rely on that.
        if (page is null) return Ok(await _svc.ListAsync(search, gradeId, status, ct));
        var (items, total) = await _svc.PageAsync(search, gradeId, status, page.Value, pageSize ?? 20, ct);
        Response.Headers["X-Total-Count"] = total.ToString();
        return Ok(items);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        var s = await _svc.GetAsync(id, ct);
        return s is null ? Fail(EducationPlatform.Application.Common.ErrorCodes.NotFound, "الطالب غير موجود") : Ok(s);
    }

    [HttpPost]
    public async Task<IActionResult> Create(CreateStudentRequest req, CancellationToken ct) =>
        Respond(await _svc.CreateAsync(req, CurrentUserId, ct));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, UpdateStudentRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateAsync(id, req, CurrentUserId, ct));

    [HttpPost("{id:guid}/parents/{parentId:guid}")]
    public async Task<IActionResult> LinkParent(Guid id, Guid parentId, CancellationToken ct) =>
        Respond(await _svc.LinkParentAsync(id, parentId, CurrentUserId, ct));

    [HttpDelete("{id:guid}/parents/{parentId:guid}")]
    public async Task<IActionResult> UnlinkParent(Guid id, Guid parentId, CancellationToken ct) =>
        Respond(await _svc.UnlinkParentAsync(id, parentId, CurrentUserId, ct));
}

using EducationPlatform.API.Auth;
using EducationPlatform.Application.Groups;
using EducationPlatform.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/groups")]
[Authorize(Policy = Policies.TeacherOnly)]
public class GroupsController : ResultControllerBase
{
    private readonly IGroupService _svc;
    public GroupsController(IGroupService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] Guid? gradeId, [FromQuery] Guid? subjectId,
        [FromQuery] GroupStatus? status, [FromQuery] string? search, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken ct)
    {
        // Without `page` the whole list is returned: pickers elsewhere rely on that.
        if (page is null) return Ok(await _svc.ListAsync(gradeId, subjectId, status, search, ct));
        var (items, total) = await _svc.PageAsync(gradeId, subjectId, status, search, page.Value, pageSize ?? 20, ct);
        Response.Headers["X-Total-Count"] = total.ToString();
        return Ok(items);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        var g = await _svc.GetAsync(id, ct);
        return g is null ? Fail(EducationPlatform.Application.Common.ErrorCodes.NotFound, "المجموعة غير موجودة") : Ok(g);
    }

    [HttpPost]
    public async Task<IActionResult> Create(GroupRequest req, CancellationToken ct) =>
        Respond(await _svc.CreateAsync(req, CurrentUserId, ct));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, GroupRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateAsync(id, req, CurrentUserId, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) =>
        Respond(await _svc.DeleteAsync(id, CurrentUserId, ct));

    [HttpPost("{id:guid}/students")]
    public async Task<IActionResult> AddStudents(Guid id, AddGroupStudentsRequest req, CancellationToken ct) =>
        Respond(await _svc.AddStudentsAsync(id, req.StudentIds, CurrentUserId, ct));

    [HttpDelete("{id:guid}/students/{studentId:guid}")]
    public async Task<IActionResult> RemoveStudent(Guid id, Guid studentId, CancellationToken ct) =>
        Respond(await _svc.RemoveStudentAsync(id, studentId, CurrentUserId, ct));
}

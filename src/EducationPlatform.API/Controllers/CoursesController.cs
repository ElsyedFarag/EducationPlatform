using EducationPlatform.API.Auth;
using EducationPlatform.Application.Courses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/courses")]
[Authorize(Policy = Policies.TeacherOnly)]
public class CoursesController : ResultControllerBase
{
    private readonly ICourseService _svc;
    public CoursesController(ICourseService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] Guid? gradeId, [FromQuery] Guid? subjectId,
        [FromQuery] bool? published, [FromQuery] string? search, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken ct)
    {
        // Without `page` the whole list is returned: pickers elsewhere rely on that.
        if (page is null) return Ok(await _svc.ListAsync(gradeId, subjectId, published, search, ct));
        var (items, total) = await _svc.PageAsync(gradeId, subjectId, published, search, page.Value, pageSize ?? 20, ct);
        Response.Headers["X-Total-Count"] = total.ToString();
        return Ok(items);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        var c = await _svc.GetAsync(id, ct);
        return c is null ? Fail(EducationPlatform.Application.Common.ErrorCodes.NotFound, "الكورس غير موجود") : Ok(c);
    }

    [HttpPost]
    public async Task<IActionResult> Create(CourseRequest req, CancellationToken ct) =>
        Respond(await _svc.CreateAsync(req, CurrentUserId, ct));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, CourseRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateAsync(id, req, CurrentUserId, ct));

    [HttpPut("{id:guid}/published")]
    public async Task<IActionResult> SetPublished(Guid id, SetPublishedRequest req, CancellationToken ct) =>
        Respond(await _svc.SetPublishedAsync(id, req.IsPublished, CurrentUserId, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) =>
        Respond(await _svc.DeleteAsync(id, CurrentUserId, ct));

    // ---- modules ----
    [HttpPost("{id:guid}/modules")]
    public async Task<IActionResult> CreateModule(Guid id, ModuleRequest req, CancellationToken ct) =>
        Respond(await _svc.CreateModuleAsync(id, req, CurrentUserId, ct));

    [HttpPut("{id:guid}/modules/order")]
    public async Task<IActionResult> ReorderModules(Guid id, ReorderRequest req, CancellationToken ct) =>
        Respond(await _svc.ReorderModulesAsync(id, req.Ids, CurrentUserId, ct));

    // ---- enrollments ----
    [HttpGet("{id:guid}/students")]
    public async Task<IActionResult> Students(Guid id, CancellationToken ct) => Ok(await _svc.ListStudentsAsync(id, ct));

    [HttpPost("{id:guid}/students")]
    public async Task<IActionResult> Enroll(Guid id, EnrollStudentsRequest req, CancellationToken ct) =>
        Respond(await _svc.EnrollStudentsAsync(id, req.StudentIds, CurrentUserId, ct));

    [HttpPost("{id:guid}/groups/{groupId:guid}")]
    public async Task<IActionResult> EnrollGroup(Guid id, Guid groupId, CancellationToken ct) =>
        Respond(await _svc.EnrollGroupAsync(id, groupId, CurrentUserId, ct));

    [HttpDelete("{id:guid}/students/{studentId:guid}")]
    public async Task<IActionResult> Unenroll(Guid id, Guid studentId, CancellationToken ct) =>
        Respond(await _svc.UnenrollAsync(id, studentId, CurrentUserId, ct));
}

using EducationPlatform.API.Auth;
using EducationPlatform.Application.Courses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/modules")]
[Authorize(Policy = Policies.TeacherOnly)]
public class ModulesController : ResultControllerBase
{
    private readonly ICourseService _courses;
    private readonly ILessonService _lessons;

    public ModulesController(ICourseService courses, ILessonService lessons)
    {
        _courses = courses; _lessons = lessons;
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, ModuleRequest req, CancellationToken ct) =>
        Respond(await _courses.UpdateModuleAsync(id, req, CurrentUserId, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) =>
        Respond(await _courses.DeleteModuleAsync(id, CurrentUserId, ct));

    [HttpPost("{id:guid}/lessons")]
    public async Task<IActionResult> CreateLesson(Guid id, LessonRequest req, CancellationToken ct) =>
        Respond(await _lessons.CreateAsync(id, req, CurrentUserId, ct));

    [HttpPut("{id:guid}/lessons/order")]
    public async Task<IActionResult> ReorderLessons(Guid id, ReorderRequest req, CancellationToken ct) =>
        Respond(await _lessons.ReorderAsync(id, req.Ids, CurrentUserId, ct));
}

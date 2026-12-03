using EducationPlatform.API.Auth;
using EducationPlatform.Application.Academic;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/grades")]
[Authorize(Policy = Policies.TeacherOnly)]
public class GradesController : ResultControllerBase
{
    private readonly IAcademicService _svc;
    public GradesController(IAcademicService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct) => Ok(await _svc.ListGradesAsync(ct));

    [HttpPost]
    public async Task<IActionResult> Create(GradeRequest req, CancellationToken ct) =>
        Respond(await _svc.CreateGradeAsync(req, ct));

    [HttpPost("seed-defaults")]
    public async Task<IActionResult> SeedDefaults(CancellationToken ct) => Respond(await _svc.SeedDefaultsAsync(ct));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, GradeRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateGradeAsync(id, req, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) =>
        Respond(await _svc.DeleteGradeAsync(id, ct));

    [HttpPut("{id:guid}/subjects")]
    public async Task<IActionResult> SetSubjects(Guid id, SetGradeSubjectsRequest req, CancellationToken ct) =>
        Respond(await _svc.SetGradeSubjectsAsync(id, req.SubjectIds, ct));
}

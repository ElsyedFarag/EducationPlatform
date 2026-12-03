using EducationPlatform.API.Auth;
using EducationPlatform.Application.Academic;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/subjects")]
[Authorize(Policy = Policies.TeacherOnly)]
public class SubjectsController : ResultControllerBase
{
    private readonly IAcademicService _svc;
    public SubjectsController(IAcademicService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct) => Ok(await _svc.ListSubjectsAsync(ct));

    [HttpPost]
    public async Task<IActionResult> Create(SubjectRequest req, CancellationToken ct) =>
        Respond(await _svc.CreateSubjectAsync(req, ct));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, SubjectRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateSubjectAsync(id, req, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) =>
        Respond(await _svc.DeleteSubjectAsync(id, ct));
}

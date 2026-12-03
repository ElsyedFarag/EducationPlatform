using EducationPlatform.API.Auth;
using EducationPlatform.Application.Academic;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/academic-years")]
[Authorize(Policy = Policies.TeacherOnly)]
public class AcademicYearsController : ResultControllerBase
{
    private readonly IAcademicService _svc;
    public AcademicYearsController(IAcademicService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct) => Ok(await _svc.ListYearsAsync(ct));

    [HttpPost]
    public async Task<IActionResult> Create(AcademicYearRequest req, CancellationToken ct) =>
        Respond(await _svc.CreateYearAsync(req, ct));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, AcademicYearRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateYearAsync(id, req, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) =>
        Respond(await _svc.DeleteYearAsync(id, ct));
}

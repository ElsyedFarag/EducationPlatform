using EducationPlatform.API.Auth;
using EducationPlatform.Application.Honor;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/honor")]
[Authorize(Policy = Policies.TeacherOnly)]
public class HonorController : ResultControllerBase
{
    private readonly IHonorService _svc;
    public HonorController(IHonorService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct) => Ok(await _svc.ListAsync(ct));

    [HttpGet("suggestions")]
    public async Task<IActionResult> Suggestions([FromQuery] int days = 30, CancellationToken ct = default) => Ok(await _svc.SuggestAsync(days, ct));

    [HttpPost]
    public async Task<IActionResult> Create(HonorAwardRequest req, CancellationToken ct) => Respond(await _svc.CreateAsync(req, ct));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, HonorAwardRequest req, CancellationToken ct) => Respond(await _svc.UpdateAsync(id, req, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) => Respond(await _svc.DeleteAsync(id, ct));

    [HttpPut("students/{studentId:guid}/consent")]
    public async Task<IActionResult> Consent(Guid studentId, ConsentRequest req, CancellationToken ct) =>
        Respond(await _svc.SetConsentAsync(studentId, req.Allow, ct));
}

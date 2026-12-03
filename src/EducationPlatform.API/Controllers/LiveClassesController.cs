using EducationPlatform.API.Auth;
using EducationPlatform.Application.LiveClasses;
using EducationPlatform.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/live-classes")]
[Authorize(Policy = Policies.TeacherOnly)]
public class LiveClassesController : ResultControllerBase
{
    private readonly ILiveClassService _svc;
    public LiveClassesController(ILiveClassService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to,
        [FromQuery] Guid? groupId, [FromQuery] LiveClassStatus? status, CancellationToken ct) =>
        Ok(await _svc.ListAsync(from, to, groupId, status, ct));

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        var c = await _svc.GetAsync(id, ct);
        return c is null ? Fail(EducationPlatform.Application.Common.ErrorCodes.NotFound, "الحصة غير موجودة") : Ok(c);
    }

    [HttpPost("generate")]
    public async Task<IActionResult> Generate(GenerateClassesRequest req, CancellationToken ct) =>
        Respond(await _svc.GenerateFromGroupAsync(req, CurrentUserId, ct));

    [HttpPost]
    public async Task<IActionResult> Create(LiveClassRequest req, CancellationToken ct) =>
        Respond(await _svc.CreateAsync(req, CurrentUserId, ct));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, LiveClassRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateAsync(id, req, CurrentUserId, ct));

    [HttpPut("{id:guid}/status")]
    public async Task<IActionResult> SetStatus(Guid id, SetLiveClassStatusRequest req, CancellationToken ct) =>
        Respond(await _svc.SetStatusAsync(id, req.Status, CurrentUserId, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) =>
        Respond(await _svc.DeleteAsync(id, CurrentUserId, ct));

    [HttpPost("{id:guid}/students")]
    public async Task<IActionResult> AddParticipants(Guid id, AddParticipantsRequest req, CancellationToken ct) =>
        Respond(await _svc.AddParticipantsAsync(id, req.StudentIds, CurrentUserId, ct));

    [HttpDelete("{id:guid}/students/{studentId:guid}")]
    public async Task<IActionResult> RemoveParticipant(Guid id, Guid studentId, CancellationToken ct) =>
        Respond(await _svc.RemoveParticipantAsync(id, studentId, CurrentUserId, ct));

    [HttpPost("{id:guid}/check-in/open")]
    public async Task<IActionResult> OpenCheckIn(Guid id, OpenCheckInRequest req, CancellationToken ct) =>
        Respond(await _svc.OpenCheckInAsync(id, req.Minutes, CurrentUserId, ct));

    [HttpPost("{id:guid}/check-in/close")]
    public async Task<IActionResult> CloseCheckIn(Guid id, CancellationToken ct) =>
        Respond(await _svc.CloseCheckInAsync(id, CurrentUserId, ct));

    [HttpPut("{id:guid}/attendance")]
    public async Task<IActionResult> SaveAttendance(Guid id, SaveAttendanceRequest req, CancellationToken ct) =>
        Respond(await _svc.SaveAttendanceAsync(id, req.Records, CurrentUserId, ct));
}

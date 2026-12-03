using EducationPlatform.API.Auth;
using EducationPlatform.Application.Reviews;
using EducationPlatform.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/reviews")]
[Authorize]
public class ReviewsController : ResultControllerBase
{
    private readonly IReviewService _svc;
    public ReviewsController(IReviewService svc) => _svc = svc;

    // ---- student / parent: only their own review; the service rejects any other role ----

    [HttpGet("mine")]
    public async Task<IActionResult> Mine(CancellationToken ct) => Respond(await _svc.GetMineAsync(CurrentUserId, ct));

    [HttpPut("mine")]
    public async Task<IActionResult> SaveMine(MyReviewRequest req, CancellationToken ct) => Respond(await _svc.SaveMineAsync(CurrentUserId, req, ct));

    [HttpDelete("mine")]
    public async Task<IActionResult> DeleteMine(CancellationToken ct) => Respond(await _svc.DeleteMineAsync(CurrentUserId, ct));

    // ---- teacher ----

    [HttpGet, Authorize(Policy = Policies.TeacherOnly)]
    public async Task<IActionResult> List([FromQuery] ReviewStatus? status, CancellationToken ct) => Ok(await _svc.ListAsync(status, ct));

    [HttpGet("summary"), Authorize(Policy = Policies.TeacherOnly)]
    public async Task<IActionResult> Summary(CancellationToken ct) => Ok(await _svc.AdminSummaryAsync(ct));

    [HttpPut("{id:guid}/status"), Authorize(Policy = Policies.TeacherOnly)]
    public async Task<IActionResult> SetStatus(Guid id, ReviewStatusRequest req, CancellationToken ct) => Respond(await _svc.SetStatusAsync(id, req.Status, ct));

    [HttpPut("{id:guid}/reply"), Authorize(Policy = Policies.TeacherOnly)]
    public async Task<IActionResult> Reply(Guid id, ReviewReplyRequest req, CancellationToken ct) => Respond(await _svc.ReplyAsync(id, req.Reply, ct));

    [HttpDelete("{id:guid}"), Authorize(Policy = Policies.TeacherOnly)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) => Respond(await _svc.DeleteAsync(id, ct));
}

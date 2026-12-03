using EducationPlatform.API.Auth;
using EducationPlatform.Application.Payments;
using EducationPlatform.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/payments")]
[Authorize(Policy = Policies.TeacherOnly)]
public class PaymentsController : ResultControllerBase
{
    private readonly IPaymentService _svc;
    public PaymentsController(IPaymentService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] PaymentStatus? status, [FromQuery] Guid? groupId, [FromQuery] Guid? courseId,
        [FromQuery] Guid? studentId, [FromQuery] string? month, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken ct)
    {
        var (items, total) = await _svc.PageAsync(status, groupId, courseId, studentId, month, page ?? 1, pageSize ?? 300, ct);
        Response.Headers["X-Total-Count"] = total.ToString();
        return Ok(items);
    }

    [HttpGet("summary")]
    public async Task<IActionResult> Summary(CancellationToken ct) => Ok(await _svc.SummaryAsync(ct));

    [HttpGet("group-report")]
    public async Task<IActionResult> GroupReport([FromQuery] Guid groupId, [FromQuery] string month, CancellationToken ct) =>
        Respond(await _svc.GroupReportAsync(groupId, month, ct));

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct) => Respond(await _svc.GetAsync(id, ct));

    [HttpPost("{id:guid}/approve")]
    public async Task<IActionResult> Approve(Guid id, CancellationToken ct) => Respond(await _svc.ApproveAsync(id, CurrentUserId, ct));

    [HttpPost("{id:guid}/reject")]
    public async Task<IActionResult> Reject(Guid id, RejectPaymentRequest req, CancellationToken ct) =>
        Respond(await _svc.RejectAsync(id, req.Reason, CurrentUserId, ct));

    [HttpPost("manual")]
    public async Task<IActionResult> RecordManual(ManualPaymentRequest req, CancellationToken ct) =>
        Respond(await _svc.RecordManualAsync(req, CurrentUserId, ct));

    [HttpGet("{id:guid}/receipt")]
    public async Task<IActionResult> Receipt(Guid id, CancellationToken ct)
    {
        var r = await _svc.OpenReceiptAsync(id, ct);
        if (!r.Succeeded) return Fail(r.ErrorCode, r.Message);
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return File(r.Data!.Content, r.Data.ContentType, r.Data.FileName);
    }
}

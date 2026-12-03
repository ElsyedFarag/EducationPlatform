using EducationPlatform.API.Auth;
using EducationPlatform.Application.Assignments;
using EducationPlatform.Application.Payments;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

/// The student's own payments. The student id always comes from the token.
[Route("api/student/payments")]
[Authorize(Policy = Policies.StudentOnly)]
public class StudentPaymentsController : ResultControllerBase
{
    private readonly IStudentPaymentService _svc;
    public StudentPaymentsController(IStudentPaymentService svc) => _svc = svc;

    public class SubmitPaymentForm
    {
        public Guid? GroupId { get; set; }
        public Guid? CourseId { get; set; }
        public string? PeriodMonth { get; set; }
        public decimal Amount { get; set; }
        public DateOnly TransferDate { get; set; }
        public string? ReferenceNumber { get; set; }
        public string? Note { get; set; }
        public IFormFile? Receipt { get; set; }
    }

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct) => Respond(await _svc.ListAsync(CurrentUserId, ct));

    [HttpGet("targets")]
    public async Task<IActionResult> Targets(CancellationToken ct) => Respond(await _svc.TargetsAsync(CurrentUserId, ct));

    /// multipart/form-data with the receipt file.
    [HttpPost]
    [RequestSizeLimit(15_000_000)]
    public async Task<IActionResult> Submit([FromForm] SubmitPaymentForm form, CancellationToken ct)
    {
        if (form.Receipt is null) return Fail(EducationPlatform.Application.Common.ErrorCodes.ValidationFailed, "أرفق صورة أو ملف الإيصال");

        await using var stream = form.Receipt.OpenReadStream();
        var req = new SubmitPaymentRequest(form.GroupId, form.CourseId, form.PeriodMonth, form.Amount, form.TransferDate, form.ReferenceNumber, form.Note);
        return Respond(await _svc.SubmitAsync(CurrentUserId, req, new NewFile(stream, form.Receipt.FileName, form.Receipt.Length), ct));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Cancel(Guid id, CancellationToken ct) => Respond(await _svc.CancelAsync(CurrentUserId, id, ct));

    [HttpGet("{id:guid}/receipt")]
    public async Task<IActionResult> Receipt(Guid id, CancellationToken ct)
    {
        var r = await _svc.OpenReceiptAsync(CurrentUserId, id, ct);
        if (!r.Succeeded) return Fail(r.ErrorCode, r.Message);
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return File(r.Data!.Content, r.Data.ContentType, r.Data.FileName);
    }
}

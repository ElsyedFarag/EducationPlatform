using EducationPlatform.API.Auth;
using EducationPlatform.Application.Assignments;
using EducationPlatform.Application.Common;
using EducationPlatform.Application.Courses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/assignments")]
[Authorize(Policy = Policies.TeacherOnly)]
public class AssignmentsController : ResultControllerBase
{
    private readonly IAssignmentService _svc;
    public AssignmentsController(IAssignmentService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] Guid? groupId, [FromQuery] Guid? courseId,
        [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken ct)
    {
        if (page is null) return Ok(await _svc.ListAsync(groupId, courseId, ct));
        var (items, total) = await _svc.PageAsync(groupId, courseId, page.Value, pageSize ?? 20, ct);
        Response.Headers["X-Total-Count"] = total.ToString();
        return Ok(items);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct) => Respond(await _svc.GetAsync(id, ct));

    [HttpPost]
    public async Task<IActionResult> Create(AssignmentRequest req, CancellationToken ct) =>
        Respond(await _svc.CreateAsync(req, CurrentUserId, ct));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, AssignmentRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateAsync(id, req, CurrentUserId, ct));

    [HttpPut("{id:guid}/published")]
    public async Task<IActionResult> SetPublished(Guid id, SetPublishedRequest req, CancellationToken ct) =>
        Respond(await _svc.SetPublishedAsync(id, req.IsPublished, CurrentUserId, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) =>
        Respond(await _svc.DeleteAsync(id, CurrentUserId, ct));

    // ---- attachments ----
    [HttpPost("{id:guid}/attachments")]
    [RequestSizeLimit(30_000_000)]
    public async Task<IActionResult> Upload(Guid id, IFormFile file, CancellationToken ct)
    {
        await using var stream = file.OpenReadStream();
        return Respond(await _svc.UploadAttachmentAsync(id, new NewFile(stream, file.FileName, file.Length), CurrentUserId, ct));
    }

    [HttpDelete("attachments/{attachmentId:guid}")]
    public async Task<IActionResult> DeleteAttachment(Guid attachmentId, CancellationToken ct) =>
        Respond(await _svc.DeleteAttachmentAsync(attachmentId, CurrentUserId, ct));

    [HttpGet("attachments/{attachmentId:guid}/file")]
    public async Task<IActionResult> DownloadAttachment(Guid attachmentId, CancellationToken ct) =>
        ToFile(await _svc.OpenAttachmentAsync(attachmentId, ct));

    // ---- submissions ----
    [HttpGet("{id:guid}/submissions/{studentId:guid}")]
    public async Task<IActionResult> GetSubmission(Guid id, Guid studentId, CancellationToken ct) =>
        Respond(await _svc.GetSubmissionAsync(id, studentId, ct));

    [HttpPut("{id:guid}/submissions/{studentId:guid}/grade")]
    public async Task<IActionResult> Grade(Guid id, Guid studentId, GradeSubmissionRequest req, CancellationToken ct) =>
        Respond(await _svc.GradeAsync(id, studentId, req, CurrentUserId, ct));

    [HttpGet("submission-files/{fileId:guid}/file")]
    public async Task<IActionResult> DownloadSubmissionFile(Guid fileId, CancellationToken ct) =>
        ToFile(await _svc.OpenSubmissionFileAsync(fileId, ct));

    private IActionResult ToFile(ServiceResult<FileContent> r)
    {
        if (!r.Succeeded) return Fail(r.ErrorCode, r.Message);
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return File(r.Data!.Content, r.Data.ContentType, r.Data.FileName); // always as a download
    }
}

using EducationPlatform.API.Auth;
using EducationPlatform.Application.Courses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/lessons")]
[Authorize(Policy = Policies.TeacherOnly)]
public class LessonsController : ResultControllerBase
{
    private readonly ILessonService _svc;
    public LessonsController(ILessonService svc) => _svc = svc;

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        var l = await _svc.GetAsync(id, ct);
        return l is null ? Fail(EducationPlatform.Application.Common.ErrorCodes.NotFound, "الدرس غير موجود") : Ok(l);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, LessonRequest req, CancellationToken ct) =>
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
    public async Task<IActionResult> Upload(Guid id, IFormFile file, [FromForm] bool allowDownload, CancellationToken ct)
    {
        await using var stream = file.OpenReadStream();
        return Respond(await _svc.UploadAttachmentAsync(id, stream, file.FileName, file.Length, allowDownload, CurrentUserId, ct));
    }

    [HttpPut("attachments/{attachmentId:guid}")]
    public async Task<IActionResult> SetDownload(Guid attachmentId, SetAttachmentDownloadRequest req, CancellationToken ct) =>
        Respond(await _svc.SetAttachmentDownloadAsync(attachmentId, req.AllowDownload, CurrentUserId, ct));

    [HttpDelete("attachments/{attachmentId:guid}")]
    public async Task<IActionResult> DeleteAttachment(Guid attachmentId, CancellationToken ct) =>
        Respond(await _svc.DeleteAttachmentAsync(attachmentId, CurrentUserId, ct));

    // Served through an authorized endpoint only: there is no permanent public URL for private files.
    [HttpGet("attachments/{attachmentId:guid}/file")]
    public async Task<IActionResult> Download(Guid attachmentId, CancellationToken ct)
    {
        var r = await _svc.OpenAttachmentAsync(attachmentId, ct);
        if (!r.Succeeded) return Fail(r.ErrorCode, r.Message);

        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return File(r.Data!.Content, r.Data.ContentType, r.Data.FileName);
    }
}

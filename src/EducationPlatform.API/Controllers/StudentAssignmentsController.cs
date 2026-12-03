using EducationPlatform.API.Auth;
using EducationPlatform.Application.Assignments;
using EducationPlatform.Application.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

/// The student's own assignments. The student id always comes from the token.
[Route("api/student")]
[Authorize(Policy = Policies.StudentOnly)]
public class StudentAssignmentsController : ResultControllerBase
{
    private readonly IStudentAssignmentService _svc;
    public StudentAssignmentsController(IStudentAssignmentService svc) => _svc = svc;

    [HttpGet("assignments")]
    public async Task<IActionResult> List(CancellationToken ct) => Respond(await _svc.ListAsync(CurrentUserId, ct));

    [HttpGet("assignments/{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct) => Respond(await _svc.GetAsync(CurrentUserId, id, ct));

    /// multipart/form-data: textAnswer, keepFileIds (repeated), files (repeated)
    [HttpPost("assignments/{id:guid}/submission")]
    [RequestSizeLimit(80_000_000)]
    public async Task<IActionResult> Submit(
        Guid id, [FromForm] string? textAnswer, [FromForm] List<Guid>? keepFileIds, List<IFormFile>? files, CancellationToken ct)
    {
        var streams = new List<Stream>();
        try
        {
            var newFiles = new List<NewFile>();
            foreach (var f in files ?? new List<IFormFile>())
            {
                var s = f.OpenReadStream();
                streams.Add(s);
                newFiles.Add(new NewFile(s, f.FileName, f.Length));
            }
            return Respond(await _svc.SubmitAsync(CurrentUserId, id, textAnswer, keepFileIds ?? new List<Guid>(), newFiles, ct));
        }
        finally
        {
            foreach (var s in streams) await s.DisposeAsync();
        }
    }

    [HttpGet("assignment-attachments/{id:guid}/file")]
    public async Task<IActionResult> DownloadAttachment(Guid id, CancellationToken ct) =>
        ToFile(await _svc.OpenAttachmentAsync(CurrentUserId, id, ct));

    [HttpGet("submission-files/{id:guid}/file")]
    public async Task<IActionResult> DownloadSubmissionFile(Guid id, CancellationToken ct) =>
        ToFile(await _svc.OpenSubmissionFileAsync(CurrentUserId, id, ct));

    private IActionResult ToFile(ServiceResult<FileContent> r)
    {
        if (!r.Succeeded) return Fail(r.ErrorCode, r.Message);
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return File(r.Data!.Content, r.Data.ContentType, r.Data.FileName);
    }
}

using EducationPlatform.API.Auth;
using EducationPlatform.Application.Quizzes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

/// The student's own quizzes. The student id always comes from the token.
[Route("api/student")]
[Authorize(Policy = Policies.StudentOnly)]
public class StudentQuizzesController : ResultControllerBase
{
    private readonly IStudentQuizService _svc;
    public StudentQuizzesController(IStudentQuizService svc) => _svc = svc;

    [HttpGet("quizzes")]
    public async Task<IActionResult> List(CancellationToken ct) => Respond(await _svc.ListAsync(CurrentUserId, ct));

    [HttpGet("quizzes/{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct) => Respond(await _svc.GetAsync(CurrentUserId, id, ct));

    /// Starts a new attempt, or resumes the one that is still running.
    [HttpPost("quizzes/{id:guid}/start")]
    public async Task<IActionResult> Start(Guid id, CancellationToken ct) => Respond(await _svc.StartAsync(CurrentUserId, id, ct));

    [HttpPost("quiz-attempts/{attemptId:guid}/submit")]
    public async Task<IActionResult> Submit(Guid attemptId, SubmitQuizRequest req, CancellationToken ct) =>
        Respond(await _svc.SubmitAsync(CurrentUserId, attemptId, req, ct));

    [HttpGet("quiz-attempts/{attemptId:guid}/result")]
    public async Task<IActionResult> Result(Guid attemptId, CancellationToken ct) => Respond(await _svc.ResultAsync(CurrentUserId, attemptId, ct));
}

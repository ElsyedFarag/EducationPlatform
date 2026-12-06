using EducationPlatform.API.Auth;
using EducationPlatform.Application.Courses;
using EducationPlatform.Application.Quizzes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/quizzes")]
[Authorize(Policy = Policies.TeacherOnly)]
public class QuizzesController : ResultControllerBase
{
    private readonly IQuizService _svc;
    public QuizzesController(IQuizService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] Guid? groupId, [FromQuery] Guid? courseId, CancellationToken ct) =>
        Ok(await _svc.ListAsync(groupId, courseId, ct));

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct) => Respond(await _svc.GetAsync(id, ct));

    [HttpPost]
    public async Task<IActionResult> Create(QuizRequest req, CancellationToken ct) => Respond(await _svc.CreateAsync(req, CurrentUserId, ct));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, QuizRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateAsync(id, req, CurrentUserId, ct));

    [HttpPut("{id:guid}/published")]
    public async Task<IActionResult> SetPublished(Guid id, SetPublishedRequest req, CancellationToken ct) =>
        Respond(await _svc.SetPublishedAsync(id, req.IsPublished, CurrentUserId, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) => Respond(await _svc.DeleteAsync(id, CurrentUserId, ct));

    // ---- questions ----
    [HttpPost("{id:guid}/questions/from-bank")]
    public async Task<IActionResult> AddFromBank(Guid id, AddFromBankRequest req, CancellationToken ct) =>
        Respond(await _svc.AddQuestionsFromBankAsync(id, req.QuestionIds, CurrentUserId, ct));

    [HttpPost("{id:guid}/questions")]
    public async Task<IActionResult> AddQuestion(Guid id, QuestionRequest req, CancellationToken ct) =>
        Respond(await _svc.AddQuestionAsync(id, req, CurrentUserId, ct));

    [HttpPut("questions/{questionId:guid}")]
    public async Task<IActionResult> UpdateQuestion(Guid questionId, QuestionRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateQuestionAsync(questionId, req, CurrentUserId, ct));

    [HttpDelete("questions/{questionId:guid}")]
    public async Task<IActionResult> DeleteQuestion(Guid questionId, CancellationToken ct) =>
        Respond(await _svc.DeleteQuestionAsync(questionId, CurrentUserId, ct));

    // ---- results ----
    [HttpGet("{id:guid}/students/{studentId:guid}/attempts")]
    public async Task<IActionResult> StudentAttempts(Guid id, Guid studentId, CancellationToken ct) =>
        Respond(await _svc.StudentAttemptsAsync(id, studentId, ct));

    [HttpPost("attempts/{attemptId:guid}/grade")]
    public async Task<IActionResult> GradeAttempt(Guid attemptId, GradeAttemptRequest req, CancellationToken ct) =>
        Respond(await _svc.GradeAttemptAsync(attemptId, req, CurrentUserId, ct));
}

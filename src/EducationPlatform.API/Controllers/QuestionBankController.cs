using EducationPlatform.API.Auth;
using EducationPlatform.Application.Quizzes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/question-bank")]
[Authorize(Policy = Policies.TeacherOnly)]
public class QuestionBankController : ResultControllerBase
{
    private readonly IQuestionBankService _svc;
    public QuestionBankController(IQuestionBankService svc) => _svc = svc;

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] Guid? subjectId, [FromQuery] string? search, CancellationToken ct) =>
        Ok(await _svc.ListAsync(subjectId, search, ct));

    [HttpPost]
    public async Task<IActionResult> Create(BankQuestionRequest req, CancellationToken ct) =>
        Respond(await _svc.CreateAsync(req, CurrentUserId, ct));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, BankQuestionRequest req, CancellationToken ct) =>
        Respond(await _svc.UpdateAsync(id, req, CurrentUserId, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) =>
        Respond(await _svc.DeleteAsync(id, CurrentUserId, ct));

    /// Copy a question that is already inside a quiz into the bank.
    [HttpPost("from-quiz-question/{questionId:guid}")]
    public async Task<IActionResult> SaveFromQuiz(Guid questionId, SaveToBankRequest req, CancellationToken ct) =>
        Respond(await _svc.SaveFromQuizQuestionAsync(questionId, req.SubjectId, CurrentUserId, ct));
}

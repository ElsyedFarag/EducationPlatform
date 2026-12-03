using EducationPlatform.Application.Reviews;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace EducationPlatform.API.Controllers;

/// Anonymous and read-only: approved reviews whose author allowed publishing, with a short name only.
[Route("api/public/reviews")]
[AllowAnonymous]
[EnableRateLimiting("public")]
public class PublicReviewsController : ResultControllerBase
{
    private readonly IReviewService _svc;
    public PublicReviewsController(IReviewService svc) => _svc = svc;

    [HttpGet("summary")]
    public async Task<IActionResult> Summary(CancellationToken ct) => Ok(await _svc.PublicSummaryAsync(ct));

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] int? stars, [FromQuery] int take = 12, CancellationToken ct = default) =>
        Ok(await _svc.ListPublicAsync(stars, take, ct));
}

using EducationPlatform.API.Auth;
using EducationPlatform.Application.Reports;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationPlatform.API.Controllers;

[Route("api/reports")]
[Authorize(Policy = Policies.TeacherOnly)]
public class ReportsController : ApiControllerBase
{
    private readonly IReportService _svc;
    public ReportsController(IReportService svc) => _svc = svc;

    [HttpGet("dashboard")]
    public async Task<IActionResult> Dashboard(CancellationToken ct) => Ok(await _svc.DashboardAsync(ct));

    [HttpGet("payments.csv")]
    public async Task<IActionResult> Payments([FromQuery] DateOnly? from, [FromQuery] DateOnly? to, CancellationToken ct) =>
        Csv(await _svc.PaymentsCsvAsync(from, to, ct));

    [HttpGet("students.csv")]
    public async Task<IActionResult> Students(CancellationToken ct) => Csv(await _svc.StudentsCsvAsync(ct));

    [HttpGet("attendance.csv")]
    public async Task<IActionResult> Attendance([FromQuery] DateOnly? from, [FromQuery] DateOnly? to, CancellationToken ct) =>
        Csv(await _svc.AttendanceCsvAsync(from, to, ct));

    [HttpGet("grades.csv")]
    public async Task<IActionResult> Grades(CancellationToken ct) => Csv(await _svc.GradesCsvAsync(ct));

    private FileContentResult Csv(CsvFile f) => File(f.Content, "text/csv; charset=utf-8", f.FileName);
}

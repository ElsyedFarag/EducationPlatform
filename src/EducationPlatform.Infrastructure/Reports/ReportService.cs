using System.Globalization;
using System.Text;
using EducationPlatform.Application.Reports;
using EducationPlatform.Domain.Entities;
using EducationPlatform.Domain.Enums;
using EducationPlatform.Infrastructure.Payments;
using EducationPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationPlatform.Infrastructure.Reports;

public class ReportService : IReportService
{
    private static readonly TimeSpan Riyadh = TimeSpan.FromHours(3);
    private readonly AppDbContext _db;
    private readonly TimeProvider _clock;

    public ReportService(AppDbContext db, TimeProvider clock) { _db = db; _clock = clock; }

    // ---------- dashboard ----------

    public async Task<DashboardDto> DashboardAsync(CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow();
        var today = PaymentRules.SaudiToday(now);
        var monthKey = today.ToString("yyyy-MM");
        var monthStart = new DateTimeOffset(today.Year, today.Month, 1, 0, 0, 0, Riyadh);
        var sixMonthsAgo = monthStart.AddMonths(-5);

        var students = await _db.Students.CountAsync(ct);
        var pendingReg = await _db.Users.CountAsync(u => u.Status == AccountStatus.Pending, ct);
        var activeGroups = await _db.Set<Group>().CountAsync(g => g.Status == GroupStatus.Active, ct);
        var publishedCourses = await _db.Set<Course>().CountAsync(c => c.IsPublished, ct);
        var pendingPayments = await _db.Set<Payment>().CountAsync(p => p.Status == PaymentStatus.Pending, ct);

        // Money and counts per month are grouped in memory: the result is at most a few hundred rows
        // and decimal sums are not translated reliably in every SQL setup.
        var approved = await _db.Set<Payment>().AsNoTracking()
            .Where(p => p.Status == PaymentStatus.Approved && p.ReviewedAt >= sixMonthsAgo)
            .Select(p => new { p.Amount, p.ReviewedAt }).ToListAsync(ct);
        var joined = await _db.Students.AsNoTracking()
            .Where(s => s.CreatedAt >= sixMonthsAgo).Select(s => s.CreatedAt).ToListAsync(ct);

        string Key(DateTimeOffset d) => d.ToOffset(Riyadh).ToString("yyyy-MM", CultureInfo.InvariantCulture);
        var months = Enumerable.Range(0, 6).Select(i => monthStart.AddMonths(i - 5).ToString("yyyy-MM", CultureInfo.InvariantCulture)).ToList();
        var revenue = months.Select(m => new MonthPoint(m, approved.Where(p => Key(p.ReviewedAt!.Value) == m).Sum(p => p.Amount))).ToList();
        var newStudents = months.Select(m => new MonthPoint(m, joined.Count(d => Key(d) == m))).ToList();
        var monthRevenue = revenue.Last().Value;

        var weekEnd = now.AddDays(7);
        var upcomingQuery = _db.Set<LiveClass>().AsNoTracking()
            .Where(c => c.Status == LiveClassStatus.Scheduled && c.StartsAt >= now && c.StartsAt < weekEnd);
        var upcomingCount = await upcomingQuery.CountAsync(ct);
        var upcoming = await upcomingQuery.OrderBy(c => c.StartsAt).Take(5)
            .Select(c => new UpcomingClassDto(c.Id, c.Title ?? c.Subject.Name, c.StartsAt, c.Group != null ? c.Group.Name : null))
            .ToListAsync(ct);

        var since = now.AddDays(-30);
        var att = await _db.Set<Attendance>().AsNoTracking()
            .Where(a => a.LiveClass.StartsAt >= since && a.LiveClass.StartsAt <= now && a.Status != AttendanceStatus.Excused)
            .GroupBy(a => a.Status == AttendanceStatus.Absent)
            .Select(g => new { Absent = g.Key, N = g.Count() }).ToListAsync(ct);
        var total = att.Sum(x => x.N);
        double? rate = total == 0 ? null : Math.Round(100.0 * att.Where(x => !x.Absent).Sum(x => x.N) / total, 1);

        var ungraded = await _db.Set<Submission>().CountAsync(s => s.Score == null, ct);

        // Members of an active group with no approved payment for the current month.
        var paidPairs = await _db.Set<Payment>().AsNoTracking()
            .Where(p => p.Status == PaymentStatus.Approved && p.PeriodMonth == monthKey && p.GroupId != null)
            .Select(p => new { p.StudentId, GroupId = p.GroupId!.Value }).ToListAsync(ct);
        var paid = paidPairs.Select(p => (p.StudentId, p.GroupId)).ToHashSet();
        var members = await _db.Set<GroupStudent>().AsNoTracking()
            .Where(gs => gs.Group.Status == GroupStatus.Active && gs.Group.Price > 0)
            .Select(gs => new { gs.StudentId, Student = gs.Student.FullName, gs.GroupId, Group = gs.Group.Name })
            .ToListAsync(ct);
        var unpaid = members.Where(m => !paid.Contains((m.StudentId, m.GroupId)))
            .OrderBy(m => m.Group).ThenBy(m => m.Student).Take(20)
            .Select(m => new UnpaidMemberDto(m.StudentId, m.Student, m.GroupId, m.Group)).ToList();

        return new DashboardDto(students, pendingReg, activeGroups, publishedCourses, monthRevenue, pendingPayments,
            upcomingCount, rate, ungraded, revenue, newStudents, upcoming, unpaid);
    }

    // ---------- CSV exports ----------

    public async Task<CsvFile> PaymentsCsvAsync(DateOnly? from, DateOnly? to, CancellationToken ct = default)
    {
        var q = _db.Set<Payment>().AsNoTracking().AsQueryable();
        if (from is not null) q = q.Where(p => p.TransferDate >= from);
        if (to is not null) q = q.Where(p => p.TransferDate <= to);
        var rows = await q.OrderByDescending(p => p.TransferDate).Select(p => new
        {
            Student = p.Student.FullName,
            Target = p.Group != null ? p.Group.Name : p.Course != null ? p.Course.Title : "",
            p.PeriodMonth, p.Amount, p.TransferDate, p.Status, p.IsManual, p.ReferenceNumber
        }).ToListAsync(ct);

        var csv = new Csv("الطالب", "المجموعة / الكورس", "الشهر", "المبلغ", "تاريخ التحويل", "الحالة", "النوع", "المرجع");
        foreach (var r in rows)
            csv.Row(r.Student, r.Target, r.PeriodMonth, r.Amount, r.TransferDate, PaymentStatusAr(r.Status), r.IsManual ? "يدوية" : "إيصال", r.ReferenceNumber);
        return csv.ToFile("payments");
    }

    public async Task<CsvFile> StudentsCsvAsync(CancellationToken ct = default)
    {
        var rows = await (from s in _db.Students.AsNoTracking()
                          join u in _db.Users.AsNoTracking() on s.UserId equals u.Id
                          orderby s.FullName
                          select new
                          {
                              s.FullName, u.Email, s.PhoneNumber,
                              Grade = s.Grade != null ? s.Grade.Name : "",
                              u.Status, s.CreatedAt
                          }).ToListAsync(ct);
        var csv = new Csv("الاسم", "البريد", "الجوال", "الصف", "حالة الحساب", "تاريخ التسجيل");
        foreach (var r in rows)
            csv.Row(r.FullName, r.Email, r.PhoneNumber, r.Grade, AccountStatusAr(r.Status), r.CreatedAt.ToOffset(Riyadh).ToString("yyyy-MM-dd"));
        return csv.ToFile("students");
    }

    public async Task<CsvFile> AttendanceCsvAsync(DateOnly? from, DateOnly? to, CancellationToken ct = default)
    {
        var q = _db.Set<Attendance>().AsNoTracking().AsQueryable();
        if (from is not null) q = q.Where(a => a.LiveClass.StartsAt >= new DateTimeOffset(from.Value.Year, from.Value.Month, from.Value.Day, 0, 0, 0, Riyadh));
        if (to is not null)
        {
            var end = new DateTimeOffset(to.Value.Year, to.Value.Month, to.Value.Day, 0, 0, 0, Riyadh).AddDays(1);
            q = q.Where(a => a.LiveClass.StartsAt < end);
        }
        var rows = await q.OrderByDescending(a => a.LiveClass.StartsAt).Select(a => new
        {
            Student = a.Student.FullName,
            Class = a.LiveClass.Title ?? a.LiveClass.Subject.Name,
            Group = a.LiveClass.Group != null ? a.LiveClass.Group.Name : "",
            a.LiveClass.StartsAt, a.Status
        }).ToListAsync(ct);
        var csv = new Csv("الطالب", "الحصة", "المجموعة", "التاريخ", "الحالة");
        foreach (var r in rows)
            csv.Row(r.Student, r.Class, r.Group, r.StartsAt.ToOffset(Riyadh).ToString("yyyy-MM-dd HH:mm"), AttendanceAr(r.Status));
        return csv.ToFile("attendance");
    }

    public async Task<CsvFile> GradesCsvAsync(CancellationToken ct = default)
    {
        var rows = await _db.Set<Submission>().AsNoTracking()
            .OrderBy(s => s.Assignment.Title).ThenBy(s => s.Student.FullName)
            .Select(s => new
            {
                Student = s.Student.FullName, Assignment = s.Assignment.Title,
                s.Score, s.Assignment.MaxScore, s.IsLate, s.SubmittedAt
            }).ToListAsync(ct);
        var csv = new Csv("الطالب", "الواجب", "الدرجة", "من", "متأخر", "وقت التسليم");
        foreach (var r in rows)
            csv.Row(r.Student, r.Assignment, r.Score, r.MaxScore, r.IsLate ? "نعم" : "لا", r.SubmittedAt.ToOffset(Riyadh).ToString("yyyy-MM-dd HH:mm"));
        return csv.ToFile("grades");
    }

    private static string PaymentStatusAr(PaymentStatus s) => s switch
    {
        PaymentStatus.Approved => "مقبولة", PaymentStatus.Rejected => "مرفوضة", _ => "بانتظار المراجعة"
    };

    private static string AccountStatusAr(AccountStatus s) => s switch
    {
        AccountStatus.Approved => "نشط", AccountStatus.Pending => "بانتظار الموافقة",
        AccountStatus.Rejected => "مرفوض", AccountStatus.Suspended => "موقوف", _ => s.ToString()
    };

    private static string AttendanceAr(AttendanceStatus s) => s switch
    {
        AttendanceStatus.Present => "حاضر", AttendanceStatus.Absent => "غائب",
        AttendanceStatus.Late => "متأخر", _ => "بعذر"
    };

    /// <summary>Minimal RFC 4180 writer. UTF-8 with BOM so Excel opens Arabic text correctly.</summary>
    private sealed class Csv
    {
        private readonly StringBuilder _sb = new();
        public Csv(params string[] header) => Row(header);

        public void Row(params object?[] cells) =>
            _sb.Append(string.Join(',', cells.Select(Cell))).Append("\r\n");

        private static string Cell(object? v)
        {
            var s = v switch
            {
                null => "",
                decimal d => d.ToString("0.##", CultureInfo.InvariantCulture),
                DateOnly d => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                IFormattable f => f.ToString(null, CultureInfo.InvariantCulture),
                _ => v.ToString() ?? ""
            };
            // A leading = + - @ would make Excel evaluate the cell as a formula (CSV injection).
            if (v is string && s.Length > 0 && (s[0] == '=' || s[0] == '+' || s[0] == '-' || s[0] == '@')) s = "'" + s;
            return s.IndexOfAny(new[] { ',', '"', '\r', '\n' }) >= 0 ? "\"" + s.Replace("\"", "\"\"") + "\"" : s;
        }

        public CsvFile ToFile(string name) =>
            new(Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(_sb.ToString())).ToArray(),
                $"{name}-{DateTime.UtcNow:yyyyMMdd}.csv");
    }
}

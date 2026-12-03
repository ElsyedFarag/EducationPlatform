using System.Text.RegularExpressions;
using EducationPlatform.Infrastructure.Storage;

namespace EducationPlatform.Infrastructure.Payments;

public static class PaymentRules
{
    public const decimal MaxAmount = 1_000_000m;
    public const long MaxReceiptBytes = 10L * 1024 * 1024;
    private static readonly string[] ReceiptExtensions = { ".pdf", ".png", ".jpg", ".jpeg" };
    private static readonly Regex MonthRegex = new(@"^\d{4}-(0[1-9]|1[0-2])$", RegexOptions.Compiled);

    /// Saudi time (UTC+3, no DST) "today".
    public static DateOnly SaudiToday(DateTimeOffset now) => DateOnly.FromDateTime(now.ToOffset(TimeSpan.FromHours(3)).DateTime);

    public static string CurrentMonth(DateTimeOffset now) => SaudiToday(now).ToString("yyyy-MM");

    /// Months in the past or up to 3 ahead are accepted (advance payment).
    public static bool IsValidMonth(string? m, DateTimeOffset now)
    {
        if (m is null || !MonthRegex.IsMatch(m)) return false;
        var cur = SaudiToday(now);
        var idx = int.Parse(m[..4]) * 12 + int.Parse(m[5..]);
        var curIdx = cur.Year * 12 + cur.Month;
        return idx >= curIdx - 24 && idx <= curIdx + 3;
    }

    public static string? ValidateAmount(decimal amount) =>
        amount <= 0 || amount > MaxAmount ? "المبلغ يجب أن يكون أكبر من صفر وأقل من مليون" : null;

    public static string? ValidateTransferDate(DateOnly d, DateTimeOffset now) =>
        d > SaudiToday(now) ? "تاريخ التحويل لا يمكن أن يكون في المستقبل"
        : d < SaudiToday(now).AddYears(-2) ? "تاريخ التحويل قديم جداً" : null;

    public static string? ValidateText(string? reference, string? note) =>
        reference is { Length: > 100 } ? "رقم العملية طويل جداً"
        : note is { Length: > 500 } ? "الملاحظة طويلة جداً" : null;

    /// Receipts are limited to PDF and images.
    public static string? ValidateReceipt(string fileName, long length, out string cleanName, out string ext, out string contentType)
    {
        var err = FileRules.Validate(fileName, length, MaxReceiptBytes, out cleanName, out ext, out contentType);
        if (err is not null) return err;
        return ReceiptExtensions.Contains(ext, StringComparer.OrdinalIgnoreCase)
            ? null
            : "الإيصال يجب أن يكون PDF أو صورة (PNG / JPG)";
    }
}

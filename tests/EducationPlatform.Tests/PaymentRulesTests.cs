using EducationPlatform.Infrastructure.Payments;
using Xunit;

namespace EducationPlatform.Tests;

public class PaymentRulesTests
{
    // 2026-06-15 12:00 UTC = 15:00 in Riyadh
    private static readonly DateTimeOffset Now = new(2026, 6, 15, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void SaudiToday_uses_utc_plus_3()
    {
        var lateUtc = new DateTimeOffset(2026, 6, 15, 22, 30, 0, TimeSpan.Zero); // already the 16th in Riyadh
        Assert.Equal(new DateOnly(2026, 6, 16), PaymentRules.SaudiToday(lateUtc));
    }

    [Theory]
    [InlineData("2026-06", true)]
    [InlineData("2026-09", true)]    // 3 months ahead is allowed
    [InlineData("2026-10", false)]   // 4 months ahead is not
    [InlineData("2024-06", true)]    // 2 years back
    [InlineData("2024-05", false)]
    [InlineData("2026-13", false)]
    [InlineData("2026-6", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void Month_window(string? month, bool valid) => Assert.Equal(valid, PaymentRules.IsValidMonth(month, Now));

    [Theory]
    [InlineData(0, false)]
    [InlineData(-5, false)]
    [InlineData(150, true)]
    [InlineData(1_000_000, true)]
    [InlineData(1_000_001, false)]
    public void Amount_range(double amount, bool ok) =>
        Assert.Equal(ok, PaymentRules.ValidateAmount((decimal)amount) is null);

    [Fact]
    public void Transfer_date_cannot_be_in_the_future_or_ancient()
    {
        Assert.Null(PaymentRules.ValidateTransferDate(new DateOnly(2026, 6, 15), Now));
        Assert.NotNull(PaymentRules.ValidateTransferDate(new DateOnly(2026, 6, 16), Now));
        Assert.NotNull(PaymentRules.ValidateTransferDate(new DateOnly(2024, 1, 1), Now));
    }

    [Theory]
    [InlineData("receipt.pdf", true)]
    [InlineData("receipt.PNG", true)]
    [InlineData("receipt.docx", false)]   // allowed for assignments, not for receipts
    [InlineData("receipt.html", false)]
    [InlineData("receipt.svg", false)]
    public void Receipt_types(string name, bool ok) =>
        Assert.Equal(ok, PaymentRules.ValidateReceipt(name, 1024, out _, out _, out _) is null);

    [Fact]
    public void Receipt_size_limit() =>
        Assert.NotNull(PaymentRules.ValidateReceipt("r.pdf", PaymentRules.MaxReceiptBytes + 1, out _, out _, out _));
}

using SplitWhy.Core.Services;

namespace SplitWhy.Tests;

public sealed class MoneyFormatterTests
{
    [Theory]
    [InlineData(0, "EUR", "€0.00")]
    [InlineData(1050, "EUR", "€10.50")]
    [InlineData(-250, "USD", "-$2.50")]
    [InlineData(99, "GBP", "£0.99")]
    [InlineData(4205, "CHF", "CHF 42.05")]
    [InlineData(100, "  usd ", "$1.00")]
    [InlineData(100, "", "€1.00")]
    public void FormatCents_FormatsCurrenciesAndSignsCorrectly(long cents, string currency, string expected)
    {
        Assert.Equal(expected, MoneyFormatter.FormatCents(cents, currency));
    }

    [Fact]
    public void FormatCents_LongMinValue_DoesNotOverflow()
    {
        var formatted = MoneyFormatter.FormatCents(long.MinValue, "EUR");
        Assert.StartsWith("-€", formatted, StringComparison.Ordinal);
    }
}

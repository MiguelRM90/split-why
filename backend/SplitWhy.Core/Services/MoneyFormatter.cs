using System.Globalization;

namespace SplitWhy.Core.Services;

public static class MoneyFormatter
{
    public static string FormatCents(long amountInCents, string currencyCode = "EUR")
    {
        var sign = amountInCents < 0 ? "-" : string.Empty;
        var abs = Math.Abs(amountInCents);
        var whole = abs / 100;
        var cents = abs % 100;
        var symbol = currencyCode.ToUpperInvariant() switch
        {
            "EUR" => "€",
            "USD" => "$",
            "GBP" => "£",
            _ => $"{currencyCode.ToUpperInvariant()} "
        };

        return string.Create(CultureInfo.InvariantCulture, $"{sign}{symbol}{whole}.{cents:D2}");
    }
}

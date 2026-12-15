using System.Globalization;

namespace SplitWhy.Core.Services;

public static class MoneyFormatter
{
    public static string FormatCents(long amountInCents, string currencyCode = DomainConstraints.DefaultCurrency)
    {
        var normalizedCurrency = string.IsNullOrWhiteSpace(currencyCode)
            ? DomainConstraints.DefaultCurrency
            : currencyCode.Trim().ToUpperInvariant();

        var sign = amountInCents < 0 ? "-" : string.Empty;
        Int128 abs = amountInCents < 0 ? -(Int128)amountInCents : amountInCents;
        var whole = abs / 100;
        var cents = (int)(abs % 100);
        var symbol = normalizedCurrency switch
        {
            "EUR" => "€",
            "USD" => "$",
            "GBP" => "£",
            _ => $"{normalizedCurrency} "
        };

        return string.Create(CultureInfo.InvariantCulture, $"{sign}{symbol}{whole}.{cents:D2}");
    }
}

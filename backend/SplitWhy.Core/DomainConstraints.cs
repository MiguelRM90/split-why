namespace SplitWhy.Core;

public static class DomainConstraints
{
    public const string DefaultCurrency = "EUR";
    public const int CurrencyCodeLength = 3;
    public const int MaxGroupNameLength = 120;
    public const int MaxPublicSlugLength = 80;
    public const int MinGroupParticipants = 2;
    public const int MaxGroupParticipants = 100;
    public const int MaxParticipantNameLength = 60;
    public const int MaxExpenseDescriptionLength = 160;
    public const long MaxExpenseAmountInCents = 100_000_000_000L;
}

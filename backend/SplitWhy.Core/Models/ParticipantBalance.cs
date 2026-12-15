namespace SplitWhy.Core.Models;

public sealed record ParticipantBalance(
    Guid ParticipantId,
    string ParticipantName,
    long TotalPaidInCents,
    long TotalOwedInCents,
    long NetBalanceInCents);

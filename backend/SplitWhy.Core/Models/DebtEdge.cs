namespace SplitWhy.Core.Models;

public sealed record DebtEdge(
    Guid FromParticipantId,
    string FromParticipantName,
    Guid ToParticipantId,
    string ToParticipantName,
    long AmountInCents);

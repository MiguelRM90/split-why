namespace SplitWhy.Api.Contracts;

public sealed record ExpenseSplitDto(
    Guid ParticipantId,
    string ParticipantName,
    long OwedAmountInCents,
    bool HasRemainderCent);

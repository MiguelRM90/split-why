namespace SplitWhy.Api.Contracts;

public sealed record ExactSplitInput(Guid ParticipantId, long OwedAmountInCents);

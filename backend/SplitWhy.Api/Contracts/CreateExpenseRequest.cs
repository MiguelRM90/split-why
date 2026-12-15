using SplitWhy.Core.Entities;

namespace SplitWhy.Api.Contracts;

public sealed record CreateExpenseRequest(
    string Description,
    long AmountInCents,
    Guid PaidByParticipantId,
    ExpenseSplitMode SplitMode,
    IReadOnlyList<Guid>? InvolvedParticipantIds,
    IReadOnlyList<ExactSplitInput>? ExactSplits,
    DateTimeOffset? Date);

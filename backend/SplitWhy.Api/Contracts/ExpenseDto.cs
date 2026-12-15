using SplitWhy.Core.Entities;

namespace SplitWhy.Api.Contracts;

public sealed record ExpenseDto(
    Guid Id,
    string Description,
    long AmountInCents,
    Guid PaidByParticipantId,
    string PaidByParticipantName,
    DateTimeOffset Date,
    ExpenseSplitMode SplitMode,
    IReadOnlyList<ExpenseSplitDto> Splits);

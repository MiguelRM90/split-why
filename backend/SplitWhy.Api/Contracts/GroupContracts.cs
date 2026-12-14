using SplitWhy.Core.Entities;
using SplitWhy.Core.Models;

namespace SplitWhy.Api.Contracts;

public sealed record CreateGroupRequest(
    string Name,
    string? Currency,
    IReadOnlyList<string> ParticipantNames);

public sealed record AddParticipantRequest(string Name);

public sealed record ExactSplitInput(Guid ParticipantId, long OwedAmountInCents);

public sealed record CreateExpenseRequest(
    string Description,
    long AmountInCents,
    Guid PaidByParticipantId,
    ExpenseSplitMode SplitMode,
    IReadOnlyList<Guid>? InvolvedParticipantIds,
    IReadOnlyList<ExactSplitInput>? ExactSplits,
    DateTimeOffset? Date);

public sealed record ParticipantDto(Guid Id, string Name);

public sealed record ExpenseSplitDto(
    Guid ParticipantId,
    string ParticipantName,
    long OwedAmountInCents,
    bool HasRemainderCent);

public sealed record ExpenseDto(
    Guid Id,
    string Description,
    long AmountInCents,
    Guid PaidByParticipantId,
    string PaidByParticipantName,
    DateTimeOffset Date,
    ExpenseSplitMode SplitMode,
    IReadOnlyList<ExpenseSplitDto> Splits);

public sealed record GroupDetailDto(
    Guid Id,
    string PublicSlug,
    string Name,
    string Currency,
    DateTimeOffset CreatedAt,
    IReadOnlyList<ParticipantDto> Participants,
    IReadOnlyList<ExpenseDto> Expenses,
    SettlementPlan Settlement);

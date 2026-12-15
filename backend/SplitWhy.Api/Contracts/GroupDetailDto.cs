using SplitWhy.Core.Models;

namespace SplitWhy.Api.Contracts;

public sealed record GroupDetailDto(
    Guid Id,
    string PublicSlug,
    string Name,
    string Currency,
    DateTimeOffset CreatedAt,
    IReadOnlyList<ParticipantDto> Participants,
    IReadOnlyList<ExpenseDto> Expenses,
    SettlementPlan Settlement);

namespace SplitWhy.Core.Models;

public enum SimplificationStepKind
{
    MutualOffset = 0,
    TransitiveElimination = 1,
    GreedyConsolidation = 2
}

public sealed record DebtEdge(
    Guid FromParticipantId,
    string FromParticipantName,
    Guid ToParticipantId,
    string ToParticipantName,
    long AmountInCents);

public sealed record ParticipantBalance(
    Guid ParticipantId,
    string ParticipantName,
    long TotalPaidInCents,
    long TotalOwedInCents,
    long NetBalanceInCents);

public sealed record SimplificationStep(
    int StepNumber,
    SimplificationStepKind Kind,
    string Title,
    string Explanation,
    long AmountInCents,
    IReadOnlyList<Guid> InvolvedParticipantIds,
    IReadOnlyList<DebtEdge> RemovedDebts,
    IReadOnlyList<DebtEdge> ResultingDebts);

public sealed record SettlementPlan(
    long TotalExpensesInCents,
    int ExpenseCount,
    IReadOnlyList<ParticipantBalance> Balances,
    IReadOnlyList<DebtEdge> InitialDirectDebts,
    IReadOnlyList<SimplificationStep> Steps,
    IReadOnlyList<DebtEdge> FinalTransfers,
    int TransfersSavedCount);

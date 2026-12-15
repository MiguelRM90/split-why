namespace SplitWhy.Core.Models;

public sealed record SettlementPlan(
    long TotalExpensesInCents,
    int ExpenseCount,
    IReadOnlyList<ParticipantBalance> Balances,
    IReadOnlyList<DebtEdge> InitialDirectDebts,
    IReadOnlyList<SimplificationStep> Steps,
    IReadOnlyList<DebtEdge> FinalTransfers,
    int TransfersSavedCount);

namespace SplitWhy.Core.Models;

public sealed record SimplificationStep(
    int StepNumber,
    SimplificationStepKind Kind,
    string Title,
    string Explanation,
    long AmountInCents,
    IReadOnlyList<Guid> InvolvedParticipantIds,
    IReadOnlyList<DebtEdge> RemovedDebts,
    IReadOnlyList<DebtEdge> ResultingDebts);

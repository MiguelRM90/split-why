using SplitWhy.Core.Entities;

namespace SplitWhy.Core.Services;

public interface IExpenseSplitCalculator
{
    IReadOnlyList<ExpenseSplit> CalculateEqualSplits(
        Guid expenseId,
        long amountInCents,
        Guid paidByParticipantId,
        IReadOnlyList<Participant> involvedParticipants);

    IReadOnlyList<ExpenseSplit> CreateValidatedExactSplits(
        Guid expenseId,
        long amountInCents,
        IReadOnlyDictionary<Guid, long> exactAmountsByParticipantId);
}

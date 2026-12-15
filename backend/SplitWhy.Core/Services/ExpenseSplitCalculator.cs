using SplitWhy.Core.Entities;

namespace SplitWhy.Core.Services;

public sealed class ExpenseSplitCalculator : IExpenseSplitCalculator
{
    public IReadOnlyList<ExpenseSplit> CalculateEqualSplits(
        Guid expenseId,
        long amountInCents,
        Guid paidByParticipantId,
        IReadOnlyList<Participant> involvedParticipants)
    {
        ValidateAmountInCents(amountInCents);
        ArgumentNullException.ThrowIfNull(involvedParticipants);

        var distinctParticipants = involvedParticipants
            .DistinctBy(p => p.Id)
            .ToList();

        if (distinctParticipants.Count == 0)
        {
            throw new ArgumentException("At least one participant must be included in an expense split.", nameof(involvedParticipants));
        }

        // Deterministic remainder assignment: payer absorbs remainder first (if included),
        // followed by remaining participants sorted case-insensitively by name, then by Id.
        var ordered = distinctParticipants
            .OrderByDescending(p => p.Id == paidByParticipantId)
            .ThenBy(p => p.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(p => p.Id)
            .ToList();

        var count = ordered.Count;
        var baseShare = amountInCents / count;
        var remainder = amountInCents % count;

        var splits = new List<ExpenseSplit>(count);
        for (var i = 0; i < count; i++)
        {
            var hasRemainder = i < remainder;
            splits.Add(new ExpenseSplit
            {
                Id = Guid.NewGuid(),
                ExpenseId = expenseId,
                ParticipantId = ordered[i].Id,
                OwedAmountInCents = baseShare + (hasRemainder ? 1 : 0),
                HasRemainderCent = hasRemainder
            });
        }

        return splits;
    }

    public IReadOnlyList<ExpenseSplit> CreateValidatedExactSplits(
        Guid expenseId,
        long amountInCents,
        IReadOnlyDictionary<Guid, long> exactAmountsByParticipantId)
    {
        ValidateAmountInCents(amountInCents);
        ArgumentNullException.ThrowIfNull(exactAmountsByParticipantId);

        if (exactAmountsByParticipantId.Count == 0)
        {
            throw new ArgumentException("Exact splits require at least one participant entry.", nameof(exactAmountsByParticipantId));
        }

        long sum = 0;
        var hasPositiveEntry = false;
        var splits = new List<ExpenseSplit>(exactAmountsByParticipantId.Count);

        foreach (var (participantId, owedCents) in exactAmountsByParticipantId)
        {
            if (owedCents < 0)
            {
                throw new ArgumentOutOfRangeException(nameof(exactAmountsByParticipantId), "Split amounts cannot be negative.");
            }

            if (owedCents > 0)
            {
                hasPositiveEntry = true;
            }

            try
            {
                sum = checked(sum + owedCents);
            }
            catch (OverflowException)
            {
                throw new ArgumentOutOfRangeException(
                    nameof(exactAmountsByParticipantId),
                    "Exact split sum exceeds maximum allowed amount.");
            }

            splits.Add(new ExpenseSplit
            {
                Id = Guid.NewGuid(),
                ExpenseId = expenseId,
                ParticipantId = participantId,
                OwedAmountInCents = owedCents,
                HasRemainderCent = false
            });
        }

        if (!hasPositiveEntry)
        {
            throw new ArgumentException("At least one split must be greater than zero.", nameof(exactAmountsByParticipantId));
        }

        if (sum != amountInCents)
        {
            throw new ArgumentException(
                $"Exact split sum ({sum} cents) must match total expense amount ({amountInCents} cents).",
                nameof(exactAmountsByParticipantId));
        }

        return splits;
    }

    private static void ValidateAmountInCents(long amountInCents)
    {
        if (amountInCents <= 0 || amountInCents > DomainConstraints.MaxExpenseAmountInCents)
        {
            throw new ArgumentOutOfRangeException(
                nameof(amountInCents),
                $"Expense amount must be between 1 and {DomainConstraints.MaxExpenseAmountInCents} cents.");
        }
    }
}

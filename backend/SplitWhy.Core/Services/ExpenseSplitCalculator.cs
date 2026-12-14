using SplitWhy.Core.Entities;

namespace SplitWhy.Core.Services;

public sealed class ExpenseSplitCalculator
{
    public IReadOnlyList<ExpenseSplit> CalculateEqualSplits(
        Guid expenseId,
        long amountInCents,
        Guid paidByParticipantId,
        IReadOnlyList<Participant> involvedParticipants)
    {
        if (amountInCents <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(amountInCents), "Expense amount must be strictly positive.");
        }

        ArgumentNullException.ThrowIfNull(involvedParticipants);

        var distinctParticipants = involvedParticipants
            .GroupBy(p => p.Id)
            .Select(g => g.First())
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
        if (amountInCents <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(amountInCents), "Expense amount must be strictly positive.");
        }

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

            sum += owedCents;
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
}

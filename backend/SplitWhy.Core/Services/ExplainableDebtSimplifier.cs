using SplitWhy.Core.Entities;
using SplitWhy.Core.Models;

namespace SplitWhy.Core.Services;

public sealed class ExplainableDebtSimplifier : IDebtSimplifier
{
    public SettlementPlan CalculateSettlement(
        IReadOnlyList<Participant> participants,
        IReadOnlyList<Expense> expenses,
        string currency = "EUR")
    {
        ArgumentNullException.ThrowIfNull(participants);
        ArgumentNullException.ThrowIfNull(expenses);

        if (participants.Count == 0)
        {
            return new SettlementPlan(0, expenses.Count, [], [], [], [], 0);
        }

        var orderedParticipants = participants
            .DistinctBy(p => p.Id)
            .OrderBy(p => p.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(p => p.Id)
            .ToList();

        var count = orderedParticipants.Count;
        var indexById = new Dictionary<Guid, int>(count);
        for (var i = 0; i < count; i++)
        {
            indexById[orderedParticipants[i].Id] = i;
        }

        var totalPaid = new long[count];
        var totalOwed = new long[count];
        var matrix = new long[count, count];
        long totalExpensesInCents = 0;

        foreach (var expense in expenses)
        {
            totalExpensesInCents += expense.AmountInCents;

            if (!indexById.TryGetValue(expense.PaidByParticipantId, out var payerIdx))
            {
                continue;
            }

            totalPaid[payerIdx] += expense.AmountInCents;

            foreach (var split in expense.Splits)
            {
                if (!indexById.TryGetValue(split.ParticipantId, out var debtorIdx) || split.OwedAmountInCents <= 0)
                {
                    continue;
                }

                totalOwed[debtorIdx] += split.OwedAmountInCents;

                if (debtorIdx != payerIdx)
                {
                    matrix[debtorIdx, payerIdx] += split.OwedAmountInCents;
                }
            }
        }

        var balances = BuildBalances(orderedParticipants, totalPaid, totalOwed);
        var initialDirectDebts = ExtractEdges(matrix, orderedParticipants);
        var steps = new List<SimplificationStep>();

        // Termination invariant:
        // Step A strictly reduces the number of positive directed edges.
        // Step B strictly reduces total graph weight sum(matrix) by delta >= 1.
        while (true)
        {
            if (TryApplyMutualOffset(matrix, orderedParticipants, currency, steps))
            {
                continue;
            }

            if (TryApplyTransitiveElimination(matrix, orderedParticipants, currency, steps))
            {
                continue;
            }

            break;
        }

        var remainingEdges = ExtractEdges(matrix, orderedParticipants);
        var greedyEdges = BuildGreedyTransfers(orderedParticipants, balances);

        IReadOnlyList<DebtEdge> finalTransfers;
        if (greedyEdges.Count < remainingEdges.Count)
        {
            var consolidatedAmount = remainingEdges.Sum(e => e.AmountInCents);
            var involvedIds = remainingEdges
                .SelectMany(e => new[] { e.FromParticipantId, e.ToParticipantId })
                .Concat(greedyEdges.SelectMany(e => new[] { e.FromParticipantId, e.ToParticipantId }))
                .Distinct()
                .ToList();

            steps.Add(new SimplificationStep(
                StepNumber: steps.Count + 1,
                Kind: SimplificationStepKind.GreedyConsolidation,
                Title: "Net-balance consolidation",
                Explanation: $"Matching remaining net balances directly reduces {remainingEdges.Count} overlapping IOUs down to {greedyEdges.Count} final transfers.",
                AmountInCents: consolidatedAmount,
                InvolvedParticipantIds: involvedIds,
                RemovedDebts: remainingEdges,
                ResultingDebts: greedyEdges));

            finalTransfers = greedyEdges;
        }
        else
        {
            finalTransfers = remainingEdges;
        }

        var transfersSaved = Math.Max(0, initialDirectDebts.Count - finalTransfers.Count);

        return new SettlementPlan(
            TotalExpensesInCents: totalExpensesInCents,
            ExpenseCount: expenses.Count,
            Balances: balances,
            InitialDirectDebts: initialDirectDebts,
            Steps: steps,
            FinalTransfers: finalTransfers,
            TransfersSavedCount: transfersSaved);
    }

    private static List<ParticipantBalance> BuildBalances(
        IReadOnlyList<Participant> participants,
        long[] totalPaid,
        long[] totalOwed)
    {
        var list = new List<ParticipantBalance>(participants.Count);
        for (var i = 0; i < participants.Count; i++)
        {
            list.Add(new ParticipantBalance(
                ParticipantId: participants[i].Id,
                ParticipantName: participants[i].Name,
                TotalPaidInCents: totalPaid[i],
                TotalOwedInCents: totalOwed[i],
                NetBalanceInCents: totalPaid[i] - totalOwed[i]));
        }

        return list;
    }

    private static bool TryApplyMutualOffset(
        long[,] matrix,
        IReadOnlyList<Participant> participants,
        string currency,
        List<SimplificationStep> steps)
    {
        var count = participants.Count;
        var bestI = -1;
        var bestJ = -1;
        long bestDelta = 0;

        for (var i = 0; i < count; i++)
        {
            for (var j = i + 1; j < count; j++)
            {
                var delta = Math.Min(matrix[i, j], matrix[j, i]);
                if (delta > bestDelta)
                {
                    bestDelta = delta;
                    bestI = i;
                    bestJ = j;
                }
            }
        }

        if (bestDelta <= 0)
        {
            return false;
        }

        // Orient (u, v) so u owes v >= v owes u for clear explanation.
        var u = matrix[bestI, bestJ] >= matrix[bestJ, bestI] ? bestI : bestJ;
        var v = u == bestI ? bestJ : bestI;

        var beforeUV = matrix[u, v];
        var beforeVU = matrix[v, u];
        matrix[u, v] -= bestDelta;
        matrix[v, u] -= bestDelta;

        var uPart = participants[u];
        var vPart = participants[v];
        var removed = new List<DebtEdge>
        {
            CreateEdge(uPart, vPart, beforeUV),
            CreateEdge(vPart, uPart, beforeVU)
        };

        var resulting = new List<DebtEdge>();
        if (matrix[u, v] > 0)
        {
            resulting.Add(CreateEdge(uPart, vPart, matrix[u, v]));
        }

        var deltaFormatted = MoneyFormatter.FormatCents(bestDelta, currency);
        var explanation = matrix[u, v] > 0
            ? $"{uPart.Name} owed {vPart.Name} {MoneyFormatter.FormatCents(beforeUV, currency)} and {vPart.Name} owed {uPart.Name} {MoneyFormatter.FormatCents(beforeVU, currency)}. Cancelling {deltaFormatted} leaves {uPart.Name} paying {vPart.Name} {MoneyFormatter.FormatCents(matrix[u, v], currency)}."
            : $"{uPart.Name} and {vPart.Name} owed each other {deltaFormatted}. Both debts cancel out completely.";

        steps.Add(new SimplificationStep(
            StepNumber: steps.Count + 1,
            Kind: SimplificationStepKind.MutualOffset,
            Title: $"Mutual offset: {uPart.Name} ↔ {vPart.Name}",
            Explanation: explanation,
            AmountInCents: bestDelta,
            InvolvedParticipantIds: [uPart.Id, vPart.Id],
            RemovedDebts: removed,
            ResultingDebts: resulting));

        return true;
    }

    private static bool TryApplyTransitiveElimination(
        long[,] matrix,
        IReadOnlyList<Participant> participants,
        string currency,
        List<SimplificationStep> steps)
    {
        var count = participants.Count;
        var bestA = -1;
        var bestB = -1;
        var bestC = -1;
        long bestDelta = 0;

        for (var a = 0; a < count; a++)
        {
            for (var b = 0; b < count; b++)
            {
                if (a == b || matrix[a, b] <= 0)
                {
                    continue;
                }

                for (var c = 0; c < count; c++)
                {
                    if (c == a || c == b || matrix[b, c] <= 0)
                    {
                        continue;
                    }

                    var delta = Math.Min(matrix[a, b], matrix[b, c]);
                    if (delta > bestDelta)
                    {
                        bestDelta = delta;
                        bestA = a;
                        bestB = b;
                        bestC = c;
                    }
                }
            }
        }

        if (bestDelta <= 0)
        {
            return false;
        }

        var aPart = participants[bestA];
        var bPart = participants[bestB];
        var cPart = participants[bestC];

        var beforeAB = matrix[bestA, bestB];
        var beforeBC = matrix[bestB, bestC];

        matrix[bestA, bestB] -= bestDelta;
        matrix[bestB, bestC] -= bestDelta;
        matrix[bestA, bestC] += bestDelta;

        var removed = new List<DebtEdge>
        {
            CreateEdge(aPart, bPart, beforeAB),
            CreateEdge(bPart, cPart, beforeBC)
        };

        var resulting = new List<DebtEdge>
        {
            CreateEdge(aPart, cPart, matrix[bestA, bestC])
        };

        if (matrix[bestA, bestB] > 0)
        {
            resulting.Add(CreateEdge(aPart, bPart, matrix[bestA, bestB]));
        }

        if (matrix[bestB, bestC] > 0)
        {
            resulting.Add(CreateEdge(bPart, cPart, matrix[bestB, bestC]));
        }

        var deltaFormatted = MoneyFormatter.FormatCents(bestDelta, currency);
        var explanation = $"{aPart.Name} owed {bPart.Name} {MoneyFormatter.FormatCents(beforeAB, currency)} while {bPart.Name} owed {cPart.Name} {MoneyFormatter.FormatCents(beforeBC, currency)}. Removing {bPart.Name} as an intermediary shifts {deltaFormatted} directly from {aPart.Name} to {cPart.Name}.";

        steps.Add(new SimplificationStep(
            StepNumber: steps.Count + 1,
            Kind: SimplificationStepKind.TransitiveElimination,
            Title: $"Intermediary removed: {bPart.Name}",
            Explanation: explanation,
            AmountInCents: bestDelta,
            InvolvedParticipantIds: [aPart.Id, bPart.Id, cPart.Id],
            RemovedDebts: removed,
            ResultingDebts: resulting));

        return true;
    }

    private static List<DebtEdge> BuildGreedyTransfers(
        IReadOnlyList<Participant> participants,
        IReadOnlyList<ParticipantBalance> balances)
    {
        var participantById = participants.ToDictionary(p => p.Id);
        var debtors = balances
            .Where(b => b.NetBalanceInCents < 0)
            .Select(b => new MutableBalance(participantById[b.ParticipantId], -b.NetBalanceInCents))
            .OrderByDescending(x => x.RemainingCents)
            .ThenBy(x => x.Participant.Name, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var creditors = balances
            .Where(b => b.NetBalanceInCents > 0)
            .Select(b => new MutableBalance(participantById[b.ParticipantId], b.NetBalanceInCents))
            .OrderByDescending(x => x.RemainingCents)
            .ThenBy(x => x.Participant.Name, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var transfers = new List<DebtEdge>();

        // Exact-match pass reduces split chains before largest-first greedy matching.
        foreach (var debtor in debtors)
        {
            if (debtor.RemainingCents == 0)
            {
                continue;
            }

            var exactCreditor = creditors.FirstOrDefault(c => c.RemainingCents == debtor.RemainingCents);
            if (exactCreditor is null)
            {
                continue;
            }

            transfers.Add(CreateEdge(debtor.Participant, exactCreditor.Participant, debtor.RemainingCents));
            debtor.RemainingCents = 0;
            exactCreditor.RemainingCents = 0;
        }

        while (true)
        {
            var debtor = debtors
                .Where(d => d.RemainingCents > 0)
                .OrderByDescending(d => d.RemainingCents)
                .ThenBy(d => d.Participant.Name, StringComparer.OrdinalIgnoreCase)
                .FirstOrDefault();

            var creditor = creditors
                .Where(c => c.RemainingCents > 0)
                .OrderByDescending(c => c.RemainingCents)
                .ThenBy(c => c.Participant.Name, StringComparer.OrdinalIgnoreCase)
                .FirstOrDefault();

            if (debtor is null || creditor is null)
            {
                break;
            }

            var transferAmount = Math.Min(debtor.RemainingCents, creditor.RemainingCents);
            transfers.Add(CreateEdge(debtor.Participant, creditor.Participant, transferAmount));
            debtor.RemainingCents -= transferAmount;
            creditor.RemainingCents -= transferAmount;
        }

        return transfers
            .OrderByDescending(e => e.AmountInCents)
            .ThenBy(e => e.FromParticipantName, StringComparer.OrdinalIgnoreCase)
            .ThenBy(e => e.ToParticipantName, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private static List<DebtEdge> ExtractEdges(long[,] matrix, IReadOnlyList<Participant> participants)
    {
        var count = participants.Count;
        var edges = new List<DebtEdge>();

        for (var i = 0; i < count; i++)
        {
            for (var j = 0; j < count; j++)
            {
                if (i != j && matrix[i, j] > 0)
                {
                    edges.Add(CreateEdge(participants[i], participants[j], matrix[i, j]));
                }
            }
        }

        return edges
            .OrderByDescending(e => e.AmountInCents)
            .ThenBy(e => e.FromParticipantName, StringComparer.OrdinalIgnoreCase)
            .ThenBy(e => e.ToParticipantName, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private static DebtEdge CreateEdge(Participant from, Participant to, long amountInCents)
        => new(from.Id, from.Name, to.Id, to.Name, amountInCents);

    private sealed class MutableBalance(Participant participant, long remainingCents)
    {
        public Participant Participant { get; } = participant;
        public long RemainingCents { get; set; } = remainingCents;
    }
}

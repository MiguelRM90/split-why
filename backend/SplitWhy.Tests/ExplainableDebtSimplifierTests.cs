using SplitWhy.Core.Entities;
using SplitWhy.Core.Models;
using SplitWhy.Core.Services;

namespace SplitWhy.Tests;

public sealed class ExplainableDebtSimplifierTests
{
    private readonly ExplainableDebtSimplifier _simplifier = new();

    [Fact]
    public void CalculateSettlement_MutualPartialOffset_EmitsMutualOffsetStepAndNetTransfer()
    {
        var ana = CreateParticipant("Ana");
        var luis = CreateParticipant("Luis");

        var expenses = new List<Expense>
        {
            CreateDirectDebtExpense(payer: luis, debtor: ana, amountInCents: 2000, "Dinner"),
            CreateDirectDebtExpense(payer: ana, debtor: luis, amountInCents: 1500, "Taxi")
        };

        var plan = _simplifier.CalculateSettlement([ana, luis], expenses, "EUR");

        Assert.Single(plan.Steps);
        Assert.Equal(SimplificationStepKind.MutualOffset, plan.Steps[0].Kind);
        Assert.Equal(1500, plan.Steps[0].AmountInCents);

        var transfer = Assert.Single(plan.FinalTransfers);
        Assert.Equal(ana.Id, transfer.FromParticipantId);
        Assert.Equal(luis.Id, transfer.ToParticipantId);
        Assert.Equal(500, transfer.AmountInCents);
        Assert.Equal(1, plan.TransfersSavedCount);
    }

    [Fact]
    public void CalculateSettlement_MutualExactOffset_CancelsOutCompletely()
    {
        var ana = CreateParticipant("Ana");
        var luis = CreateParticipant("Luis");

        var expenses = new List<Expense>
        {
            CreateDirectDebtExpense(payer: luis, debtor: ana, amountInCents: 1500, "Lunch"),
            CreateDirectDebtExpense(payer: ana, debtor: luis, amountInCents: 1500, "Tickets")
        };

        var plan = _simplifier.CalculateSettlement([ana, luis], expenses, "EUR");

        Assert.Single(plan.Steps);
        Assert.Equal(SimplificationStepKind.MutualOffset, plan.Steps[0].Kind);
        Assert.Empty(plan.FinalTransfers);
        Assert.Equal(2, plan.TransfersSavedCount);
    }

    [Fact]
    public void CalculateSettlement_TransitiveChain_EliminatesIntermediary()
    {
        var ana = CreateParticipant("Ana");
        var luis = CreateParticipant("Luis");
        var marta = CreateParticipant("Marta");

        var expenses = new List<Expense>
        {
            CreateDirectDebtExpense(payer: luis, debtor: ana, amountInCents: 1000, "Coffee"),
            CreateDirectDebtExpense(payer: marta, debtor: luis, amountInCents: 1000, "Museum")
        };

        var plan = _simplifier.CalculateSettlement([ana, luis, marta], expenses, "EUR");

        var step = Assert.Single(plan.Steps);
        Assert.Equal(SimplificationStepKind.TransitiveElimination, step.Kind);
        Assert.Equal(1000, step.AmountInCents);
        Assert.Contains("Luis", step.Explanation);

        var transfer = Assert.Single(plan.FinalTransfers);
        Assert.Equal(ana.Id, transfer.FromParticipantId);
        Assert.Equal(marta.Id, transfer.ToParticipantId);
        Assert.Equal(1000, transfer.AmountInCents);
    }

    [Fact]
    public void CalculateSettlement_ThreePersonCircularDebt_ReducesToZeroTransfers()
    {
        var ana = CreateParticipant("Ana");
        var luis = CreateParticipant("Luis");
        var marta = CreateParticipant("Marta");

        var expenses = new List<Expense>
        {
            CreateDirectDebtExpense(payer: luis, debtor: ana, amountInCents: 1000, "E1"),
            CreateDirectDebtExpense(payer: marta, debtor: luis, amountInCents: 1000, "E2"),
            CreateDirectDebtExpense(payer: ana, debtor: marta, amountInCents: 1000, "E3")
        };

        var plan = _simplifier.CalculateSettlement([ana, luis, marta], expenses, "EUR");

        Assert.Empty(plan.FinalTransfers);
        Assert.All(plan.Balances, b => Assert.Equal(0, b.NetBalanceInCents));
        Assert.Contains(plan.Steps, s => s.Kind == SimplificationStepKind.TransitiveElimination);
        Assert.Contains(plan.Steps, s => s.Kind == SimplificationStepKind.MutualOffset);
    }

    [Fact]
    public void CalculateSettlement_CrossedBipartiteDebts_ConsolidatesToMinimumTransfers()
    {
        var a = CreateParticipant("Alice");
        var b = CreateParticipant("Bob");
        var c = CreateParticipant("Carlos");
        var d = CreateParticipant("Diana");

        var expenses = new List<Expense>
        {
            CreateDirectDebtExpense(payer: c, debtor: a, amountInCents: 500, "E1"),
            CreateDirectDebtExpense(payer: d, debtor: a, amountInCents: 500, "E2"),
            CreateDirectDebtExpense(payer: c, debtor: b, amountInCents: 500, "E3"),
            CreateDirectDebtExpense(payer: d, debtor: b, amountInCents: 500, "E4")
        };

        var plan = _simplifier.CalculateSettlement([a, b, c, d], expenses, "EUR");

        Assert.Equal(4, plan.InitialDirectDebts.Count);
        Assert.Equal(2, plan.FinalTransfers.Count);
        Assert.All(plan.FinalTransfers, t => Assert.Equal(1000, t.AmountInCents));
        Assert.Contains(plan.Steps, s => s.Kind == SimplificationStepKind.GreedyConsolidation);
    }

    [Fact]
    public void CalculateSettlement_RealisticGroupTrip_ConservesNetBalancesAndTotals()
    {
        var calculator = new ExpenseSplitCalculator();
        var ana = CreateParticipant("Ana");
        var luis = CreateParticipant("Luis");
        var marta = CreateParticipant("Marta");
        var diego = CreateParticipant("Diego");
        Participant[] all = [ana, luis, marta, diego];

        var e1Id = Guid.NewGuid();
        var e2Id = Guid.NewGuid();
        var e3Id = Guid.NewGuid();

        var expenses = new List<Expense>
        {
            new()
            {
                Id = e1Id,
                GroupId = ana.GroupId,
                Description = "Airbnb",
                AmountInCents = 24000,
                PaidByParticipantId = ana.Id,
                SplitMode = ExpenseSplitMode.Equal,
                Splits = [.. calculator.CalculateEqualSplits(e1Id, 24000, ana.Id, all)]
            },
            new()
            {
                Id = e2Id,
                GroupId = ana.GroupId,
                Description = "Car Rental",
                AmountInCents = 10000,
                PaidByParticipantId = luis.Id,
                SplitMode = ExpenseSplitMode.Equal,
                Splits = [.. calculator.CalculateEqualSplits(e2Id, 10000, luis.Id, [ana, luis, marta])]
            },
            new()
            {
                Id = e3Id,
                GroupId = ana.GroupId,
                Description = "Groceries",
                AmountInCents = 6400,
                PaidByParticipantId = marta.Id,
                SplitMode = ExpenseSplitMode.Equal,
                Splits = [.. calculator.CalculateEqualSplits(e3Id, 6400, marta.Id, all)]
            }
        };

        var plan = _simplifier.CalculateSettlement(all, expenses, "EUR");

        Assert.Equal(40400, plan.TotalExpensesInCents);
        Assert.Equal(0, plan.Balances.Sum(b => b.NetBalanceInCents));

        // Verify final transfers reproduce exact net balance of every participant.
        foreach (var balance in plan.Balances)
        {
            var received = plan.FinalTransfers
                .Where(t => t.ToParticipantId == balance.ParticipantId)
                .Sum(t => t.AmountInCents);
            var sent = plan.FinalTransfers
                .Where(t => t.FromParticipantId == balance.ParticipantId)
                .Sum(t => t.AmountInCents);

            Assert.Equal(balance.NetBalanceInCents, received - sent);
        }
    }

    [Fact]
    public void CalculateSettlement_DuplicateParticipantEntries_DeduplicatesSafely()
    {
        var ana = CreateParticipant("Ana");
        var luis = CreateParticipant("Luis");
        var expenses = new List<Expense>
        {
            CreateDirectDebtExpense(payer: luis, debtor: ana, amountInCents: 1000, "Dinner")
        };

        var plan = _simplifier.CalculateSettlement([ana, ana, luis], expenses, "EUR");

        Assert.Equal(2, plan.Balances.Count);
        var transfer = Assert.Single(plan.FinalTransfers);
        Assert.Equal(1000, transfer.AmountInCents);
    }

    private static Participant CreateParticipant(string name)
        => new() { Id = Guid.NewGuid(), GroupId = Guid.NewGuid(), Name = name };

    private static Expense CreateDirectDebtExpense(
        Participant payer,
        Participant debtor,
        long amountInCents,
        string description)
    {
        var expenseId = Guid.NewGuid();
        return new Expense
        {
            Id = expenseId,
            GroupId = payer.GroupId,
            Description = description,
            AmountInCents = amountInCents,
            PaidByParticipantId = payer.Id,
            SplitMode = ExpenseSplitMode.Exact,
            Splits =
            [
                new ExpenseSplit
                {
                    Id = Guid.NewGuid(),
                    ExpenseId = expenseId,
                    ParticipantId = debtor.Id,
                    OwedAmountInCents = amountInCents,
                    HasRemainderCent = false
                }
            ]
        };
    }
}

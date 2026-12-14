using SplitWhy.Core.Entities;
using SplitWhy.Core.Models;

namespace SplitWhy.Core.Services;

public interface IDebtSimplifier
{
    SettlementPlan CalculateSettlement(
        IReadOnlyList<Participant> participants,
        IReadOnlyList<Expense> expenses,
        string currency = "EUR");
}

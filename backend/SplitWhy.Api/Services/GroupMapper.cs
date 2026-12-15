using SplitWhy.Api.Contracts;
using SplitWhy.Core.Entities;
using SplitWhy.Core.Services;

namespace SplitWhy.Api.Services;

public sealed class GroupMapper(IDebtSimplifier debtSimplifier) : IGroupMapper
{
    public GroupDetailDto MapGroupDetail(Group group)
    {
        ArgumentNullException.ThrowIfNull(group);

        var participantsById = group.Participants.ToDictionary(p => p.Id, p => p.Name);

        var participantDtos = group.Participants
            .OrderBy(p => p.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(p => p.Id)
            .Select(p => new ParticipantDto(p.Id, p.Name))
            .ToList();

        var expenseDtos = group.Expenses
            .OrderByDescending(e => e.Date)
            .ThenBy(e => e.Id)
            .Select(e => new ExpenseDto(
                Id: e.Id,
                Description: e.Description,
                AmountInCents: e.AmountInCents,
                PaidByParticipantId: e.PaidByParticipantId,
                PaidByParticipantName: participantsById.GetValueOrDefault(e.PaidByParticipantId, "Unknown"),
                Date: e.Date,
                SplitMode: e.SplitMode,
                Splits: e.Splits
                    .OrderByDescending(s => s.ParticipantId == e.PaidByParticipantId)
                    .ThenBy(s => participantsById.GetValueOrDefault(s.ParticipantId, string.Empty), StringComparer.OrdinalIgnoreCase)
                    .ThenBy(s => s.ParticipantId)
                    .Select(s => new ExpenseSplitDto(
                        ParticipantId: s.ParticipantId,
                        ParticipantName: participantsById.GetValueOrDefault(s.ParticipantId, "Unknown"),
                        OwedAmountInCents: s.OwedAmountInCents,
                        HasRemainderCent: s.HasRemainderCent))
                    .ToList()))
            .ToList();

        var settlement = debtSimplifier.CalculateSettlement(group.Participants, group.Expenses, group.Currency);

        return new GroupDetailDto(
            Id: group.Id,
            PublicSlug: group.PublicSlug,
            Name: group.Name,
            Currency: group.Currency,
            CreatedAt: group.CreatedAt,
            Participants: participantDtos,
            Expenses: expenseDtos,
            Settlement: settlement);
    }
}

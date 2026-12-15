using Microsoft.EntityFrameworkCore;
using SplitWhy.Api.Contracts;
using SplitWhy.Api.Data;
using SplitWhy.Core;
using SplitWhy.Core.Entities;
using SplitWhy.Core.Models;
using SplitWhy.Core.Services;

namespace SplitWhy.Api.Services;

public sealed class GroupService(
    SplitWhyDbContext db,
    IExpenseSplitCalculator splitCalculator,
    IDebtSimplifier debtSimplifier,
    IGroupMapper mapper,
    ISlugGenerator slugGenerator,
    TimeProvider timeProvider) : IGroupService
{
    private const int MaxSlugGenerationAttempts = 5;

    public async Task<ServiceResult<GroupDetailDto>> CreateGroupAsync(CreateGroupRequest request, CancellationToken ct)
    {
        var groupName = request.Name?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(groupName))
        {
            return ServiceResult<GroupDetailDto>.Validation("Group name is required.");
        }

        if (groupName.Length > DomainConstraints.MaxGroupNameLength)
        {
            return ServiceResult<GroupDetailDto>.Validation(
                $"Group name cannot exceed {DomainConstraints.MaxGroupNameLength} characters.");
        }

        var currency = string.IsNullOrWhiteSpace(request.Currency)
            ? DomainConstraints.DefaultCurrency
            : request.Currency.Trim().ToUpperInvariant();

        if (currency.Length != DomainConstraints.CurrencyCodeLength || !currency.All(char.IsAsciiLetterUpper))
        {
            return ServiceResult<GroupDetailDto>.Validation(
                "Currency must be a valid 3-letter ISO-4217 code (e.g. EUR, USD, GBP).");
        }

        var cleanedNames = (request.ParticipantNames ?? [])
            .Select(n => n?.Trim() ?? string.Empty)
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (cleanedNames.Count < DomainConstraints.MinGroupParticipants)
        {
            return ServiceResult<GroupDetailDto>.Validation(
                "At least two distinct participants are required.");
        }

        if (cleanedNames.Count > DomainConstraints.MaxGroupParticipants)
        {
            return ServiceResult<GroupDetailDto>.Validation(
                $"A group cannot exceed {DomainConstraints.MaxGroupParticipants} participants.");
        }

        if (cleanedNames.Any(n => n.Length > DomainConstraints.MaxParticipantNameLength))
        {
            return ServiceResult<GroupDetailDto>.Validation(
                $"Participant names cannot exceed {DomainConstraints.MaxParticipantNameLength} characters.");
        }

        var publicSlug = await GenerateUniqueSlugAsync(groupName, ct);
        if (publicSlug is null)
        {
            return ServiceResult<GroupDetailDto>.Conflict(
                "Could not allocate a unique group link. Please try again.");
        }

        var groupId = Guid.NewGuid();
        var group = new Group
        {
            Id = groupId,
            PublicSlug = publicSlug,
            Name = groupName,
            Currency = currency,
            CreatedAt = timeProvider.GetUtcNow(),
            Participants = cleanedNames.Select(name => new Participant
            {
                Id = Guid.NewGuid(),
                GroupId = groupId,
                Name = name
            }).ToList()
        };

        db.Groups.Add(group);
        await db.SaveChangesAsync(ct);

        return ServiceResult<GroupDetailDto>.Success(mapper.MapGroupDetail(group));
    }

    public async Task<ServiceResult<GroupDetailDto>> GetGroupBySlugAsync(string slug, CancellationToken ct)
    {
        var group = await LoadGroupBySlugAsync(slug, asNoTracking: true, ct);
        return group is null
            ? ServiceResult<GroupDetailDto>.NotFound("Group not found.")
            : ServiceResult<GroupDetailDto>.Success(mapper.MapGroupDetail(group));
    }

    public async Task<ServiceResult<GroupDetailDto>> AddParticipantAsync(
        string slug,
        AddParticipantRequest request,
        CancellationToken ct)
    {
        var name = request.Name?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(name))
        {
            return ServiceResult<GroupDetailDto>.Validation("Participant name is required.");
        }

        if (name.Length > DomainConstraints.MaxParticipantNameLength)
        {
            return ServiceResult<GroupDetailDto>.Validation(
                $"Participant name cannot exceed {DomainConstraints.MaxParticipantNameLength} characters.");
        }

        var group = await LoadGroupBySlugAsync(slug, asNoTracking: false, ct);
        if (group is null)
        {
            return ServiceResult<GroupDetailDto>.NotFound("Group not found.");
        }

        if (group.Participants.Count >= DomainConstraints.MaxGroupParticipants)
        {
            return ServiceResult<GroupDetailDto>.Validation(
                $"A group cannot exceed {DomainConstraints.MaxGroupParticipants} participants.");
        }

        if (group.Participants.Any(p => string.Equals(p.Name, name, StringComparison.OrdinalIgnoreCase)))
        {
            return ServiceResult<GroupDetailDto>.Conflict(
                $"Participant '{name}' already exists in this group.");
        }

        var participant = new Participant
        {
            Id = Guid.NewGuid(),
            GroupId = group.Id,
            Name = name
        };

        db.Participants.Add(participant);
        await db.SaveChangesAsync(ct);

        // Guard against providers or tracking configurations that do not auto-fixup navigation collections.
        if (!group.Participants.Contains(participant))
        {
            group.Participants.Add(participant);
        }

        return ServiceResult<GroupDetailDto>.Success(mapper.MapGroupDetail(group));
    }

    public async Task<ServiceResult<GroupDetailDto>> RemoveParticipantAsync(
        string slug,
        Guid participantId,
        CancellationToken ct)
    {
        var group = await LoadGroupBySlugAsync(slug, asNoTracking: false, ct);
        if (group is null)
        {
            return ServiceResult<GroupDetailDto>.NotFound("Group not found.");
        }

        var participant = group.Participants.FirstOrDefault(p => p.Id == participantId);
        if (participant is null)
        {
            return ServiceResult<GroupDetailDto>.NotFound("Participant not found.");
        }

        var isReferenced = group.Expenses.Any(e =>
            e.PaidByParticipantId == participantId ||
            e.Splits.Any(s => s.ParticipantId == participantId && s.OwedAmountInCents > 0));

        if (isReferenced)
        {
            return ServiceResult<GroupDetailDto>.Conflict(
                $"Cannot remove '{participant.Name}' while referenced in recorded expenses.");
        }

        // Remove any 0-cent split rows so relational DeleteBehavior.Restrict FK constraints stay valid.
        foreach (var expense in group.Expenses)
        {
            var zeroSplits = expense.Splits
                .Where(s => s.ParticipantId == participantId)
                .ToList();

            foreach (var split in zeroSplits)
            {
                db.ExpenseSplits.Remove(split);
                expense.Splits.Remove(split);
            }
        }

        db.Participants.Remove(participant);
        group.Participants.Remove(participant);
        await db.SaveChangesAsync(ct);

        return ServiceResult<GroupDetailDto>.Success(mapper.MapGroupDetail(group));
    }

    public async Task<ServiceResult<GroupDetailDto>> AddExpenseAsync(
        string slug,
        CreateExpenseRequest request,
        CancellationToken ct)
    {
        if (!Enum.IsDefined(request.SplitMode))
        {
            return ServiceResult<GroupDetailDto>.Validation("Unsupported expense split mode.");
        }

        var description = request.Description?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(description))
        {
            return ServiceResult<GroupDetailDto>.Validation("Expense description is required.");
        }

        if (description.Length > DomainConstraints.MaxExpenseDescriptionLength)
        {
            return ServiceResult<GroupDetailDto>.Validation(
                $"Expense description cannot exceed {DomainConstraints.MaxExpenseDescriptionLength} characters.");
        }

        if (request.AmountInCents <= 0 || request.AmountInCents > DomainConstraints.MaxExpenseAmountInCents)
        {
            return ServiceResult<GroupDetailDto>.Validation(
                $"Amount in cents must be between 1 and {DomainConstraints.MaxExpenseAmountInCents}.");
        }

        var group = await LoadGroupBySlugAsync(slug, asNoTracking: false, ct);
        if (group is null)
        {
            return ServiceResult<GroupDetailDto>.NotFound("Group not found.");
        }

        var participantIds = group.Participants.Select(p => p.Id).ToHashSet();
        if (!participantIds.Contains(request.PaidByParticipantId))
        {
            return ServiceResult<GroupDetailDto>.Validation("Payer does not belong to this group.");
        }

        var expenseId = Guid.NewGuid();
        IReadOnlyList<ExpenseSplit> splits;

        try
        {
            if (request.SplitMode == ExpenseSplitMode.Exact)
            {
                var rawExactSplits = request.ExactSplits ?? [];
                if (rawExactSplits.Count == 0)
                {
                    return ServiceResult<GroupDetailDto>.Validation(
                        "Exact splits require at least one participant entry.");
                }

                if (rawExactSplits.Any(x => x.OwedAmountInCents < 0))
                {
                    return ServiceResult<GroupDetailDto>.Validation("Split amounts cannot be negative.");
                }

                if (rawExactSplits.Any(x => !participantIds.Contains(x.ParticipantId)))
                {
                    return ServiceResult<GroupDetailDto>.Validation(
                        "All split participants must belong to this group.");
                }

                var exactMap = new Dictionary<Guid, long>();
                foreach (var item in rawExactSplits)
                {
                    exactMap.TryGetValue(item.ParticipantId, out var current);
                    exactMap[item.ParticipantId] = checked(current + item.OwedAmountInCents);
                }

                splits = splitCalculator.CreateValidatedExactSplits(expenseId, request.AmountInCents, exactMap);
            }
            else
            {
                List<Participant> involvedParticipants;
                if (request.InvolvedParticipantIds is { Count: > 0 } requestedIds)
                {
                    var distinctRequestedIds = requestedIds.Distinct().ToList();
                    if (distinctRequestedIds.Any(id => !participantIds.Contains(id)))
                    {
                        return ServiceResult<GroupDetailDto>.Validation(
                            "All split participants must belong to this group.");
                    }

                    var requestedSet = distinctRequestedIds.ToHashSet();
                    involvedParticipants = group.Participants
                        .Where(p => requestedSet.Contains(p.Id))
                        .ToList();
                }
                else
                {
                    involvedParticipants = [.. group.Participants];
                }

                if (involvedParticipants.Count == 0)
                {
                    return ServiceResult<GroupDetailDto>.Validation(
                        "Select at least one valid participant to split with.");
                }

                splits = splitCalculator.CalculateEqualSplits(
                    expenseId,
                    request.AmountInCents,
                    request.PaidByParticipantId,
                    involvedParticipants);
            }
        }
        catch (OverflowException)
        {
            return ServiceResult<GroupDetailDto>.Validation("Exact split sum exceeds maximum allowed amount.");
        }
        catch (ArgumentException ex)
        {
            return ServiceResult<GroupDetailDto>.Validation(ex.Message);
        }

        var expense = new Expense
        {
            Id = expenseId,
            GroupId = group.Id,
            Description = description,
            AmountInCents = request.AmountInCents,
            PaidByParticipantId = request.PaidByParticipantId,
            Date = request.Date ?? timeProvider.GetUtcNow(),
            SplitMode = request.SplitMode,
            Splits = [.. splits]
        };

        db.Expenses.Add(expense);
        await db.SaveChangesAsync(ct);

        // Guard against providers or tracking configurations that do not auto-fixup navigation collections.
        if (!group.Expenses.Contains(expense))
        {
            group.Expenses.Add(expense);
        }

        return ServiceResult<GroupDetailDto>.Success(mapper.MapGroupDetail(group));
    }

    public async Task<ServiceResult<GroupDetailDto>> DeleteExpenseAsync(
        string slug,
        Guid expenseId,
        CancellationToken ct)
    {
        var group = await LoadGroupBySlugAsync(slug, asNoTracking: false, ct);
        if (group is null)
        {
            return ServiceResult<GroupDetailDto>.NotFound("Group not found.");
        }

        var expense = group.Expenses.FirstOrDefault(e => e.Id == expenseId);
        if (expense is null)
        {
            return ServiceResult<GroupDetailDto>.NotFound("Expense not found.");
        }

        db.Expenses.Remove(expense);
        group.Expenses.Remove(expense);
        await db.SaveChangesAsync(ct);

        return ServiceResult<GroupDetailDto>.Success(mapper.MapGroupDetail(group));
    }

    public async Task<ServiceResult<SettlementPlan>> GetSettlementAsync(string slug, CancellationToken ct)
    {
        var group = await LoadGroupBySlugAsync(slug, asNoTracking: true, ct);
        return group is null
            ? ServiceResult<SettlementPlan>.NotFound("Group not found.")
            : ServiceResult<SettlementPlan>.Success(
                debtSimplifier.CalculateSettlement(group.Participants, group.Expenses, group.Currency));
    }

    private async Task<string?> GenerateUniqueSlugAsync(string groupName, CancellationToken ct)
    {
        for (var attempt = 0; attempt < MaxSlugGenerationAttempts; attempt++)
        {
            var candidate = slugGenerator.Generate(groupName);
            var exists = await db.Groups.AsNoTracking().AnyAsync(g => g.PublicSlug == candidate, ct);
            if (!exists)
            {
                return candidate;
            }
        }

        return null;
    }

    private Task<Group?> LoadGroupBySlugAsync(string slug, bool asNoTracking, CancellationToken ct)
    {
        IQueryable<Group> query = db.Groups
            .Include(g => g.Participants)
            .Include(g => g.Expenses)
                .ThenInclude(e => e.Splits)
            .AsSplitQuery();

        if (asNoTracking)
        {
            query = query.AsNoTracking();
        }

        return query.FirstOrDefaultAsync(g => g.PublicSlug == slug, ct);
    }
}

using Microsoft.EntityFrameworkCore;
using SplitWhy.Api.Contracts;
using SplitWhy.Api.Data;
using SplitWhy.Api.Services;
using SplitWhy.Core.Entities;
using SplitWhy.Core.Services;

namespace SplitWhy.Api.Endpoints;

public static class GroupEndpoints
{
    public static IEndpointRouteBuilder MapSplitWhyEndpoints(this IEndpointRouteBuilder app, string databaseProvider)
    {
        var api = app.MapGroup("/api");

        api.MapGet("/health", () => Results.Ok(new
        {
            status = "ok",
            service = "SplitWhy.Api",
            databaseProvider
        }));

        api.MapPost("/groups", async (
            CreateGroupRequest request,
            SplitWhyDbContext db,
            GroupMappingService mapper,
            CancellationToken ct) =>
        {
            var groupName = request.Name?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(groupName))
            {
                return Results.BadRequest(new { error = "Group name is required." });
            }

            var cleanedNames = (request.ParticipantNames ?? [])
                .Select(n => n.Trim())
                .Where(n => !string.IsNullOrWhiteSpace(n))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            if (cleanedNames.Count < 2)
            {
                return Results.BadRequest(new { error = "At least two distinct participants are required." });
            }

            var currency = string.IsNullOrWhiteSpace(request.Currency)
                ? "EUR"
                : request.Currency.Trim().ToUpperInvariant();

            var groupId = Guid.NewGuid();
            var group = new Group
            {
                Id = groupId,
                PublicSlug = SlugGenerator.Generate(groupName),
                Name = groupName,
                Currency = currency,
                CreatedAt = DateTimeOffset.UtcNow,
                Participants = cleanedNames.Select(name => new Participant
                {
                    Id = Guid.NewGuid(),
                    GroupId = groupId,
                    Name = name
                }).ToList()
            };

            db.Groups.Add(group);
            await db.SaveChangesAsync(ct);

            var dto = mapper.MapGroupDetail(group);
            return Results.Created($"/api/groups/{group.PublicSlug}", dto);
        });

        api.MapGet("/groups/{slug}", async (
            string slug,
            SplitWhyDbContext db,
            GroupMappingService mapper,
            CancellationToken ct) =>
        {
            var group = await LoadGroupBySlugAsync(db, slug, ct);
            return group is null
                ? Results.NotFound(new { error = "Group not found." })
                : Results.Ok(mapper.MapGroupDetail(group));
        });

        api.MapPost("/groups/{slug}/participants", async (
            string slug,
            AddParticipantRequest request,
            SplitWhyDbContext db,
            GroupMappingService mapper,
            CancellationToken ct) =>
        {
            var group = await LoadGroupBySlugAsync(db, slug, ct);
            if (group is null)
            {
                return Results.NotFound(new { error = "Group not found." });
            }

            var name = request.Name?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(name))
            {
                return Results.BadRequest(new { error = "Participant name is required." });
            }

            if (group.Participants.Any(p => string.Equals(p.Name, name, StringComparison.OrdinalIgnoreCase)))
            {
                return Results.Conflict(new { error = $"Participant '{name}' already exists in this group." });
            }

            var participant = new Participant
            {
                Id = Guid.NewGuid(),
                GroupId = group.Id,
                Name = name
            };

            db.Participants.Add(participant);
            group.Participants.Add(participant);
            await db.SaveChangesAsync(ct);

            return Results.Ok(mapper.MapGroupDetail(group));
        });

        api.MapDelete("/groups/{slug}/participants/{participantId:guid}", async (
            string slug,
            Guid participantId,
            SplitWhyDbContext db,
            GroupMappingService mapper,
            CancellationToken ct) =>
        {
            var group = await LoadGroupBySlugAsync(db, slug, ct);
            if (group is null)
            {
                return Results.NotFound(new { error = "Group not found." });
            }

            var participant = group.Participants.FirstOrDefault(p => p.Id == participantId);
            if (participant is null)
            {
                return Results.NotFound(new { error = "Participant not found." });
            }

            var isReferenced = group.Expenses.Any(e =>
                e.PaidByParticipantId == participantId ||
                e.Splits.Any(s => s.ParticipantId == participantId && s.OwedAmountInCents > 0));

            if (isReferenced)
            {
                return Results.Conflict(new
                {
                    error = $"Cannot remove '{participant.Name}' while referenced in recorded expenses."
                });
            }

            db.Participants.Remove(participant);
            group.Participants.Remove(participant);
            await db.SaveChangesAsync(ct);

            return Results.Ok(mapper.MapGroupDetail(group));
        });

        api.MapPost("/groups/{slug}/expenses", async (
            string slug,
            CreateExpenseRequest request,
            SplitWhyDbContext db,
            ExpenseSplitCalculator splitCalculator,
            GroupMappingService mapper,
            CancellationToken ct) =>
        {
            var group = await LoadGroupBySlugAsync(db, slug, ct);
            if (group is null)
            {
                return Results.NotFound(new { error = "Group not found." });
            }

            var description = request.Description?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(description))
            {
                return Results.BadRequest(new { error = "Expense description is required." });
            }

            if (request.AmountInCents <= 0)
            {
                return Results.BadRequest(new { error = "Amount in cents must be greater than zero." });
            }

            if (group.Participants.All(p => p.Id != request.PaidByParticipantId))
            {
                return Results.BadRequest(new { error = "Payer does not belong to this group." });
            }

            var expenseId = Guid.NewGuid();
            IReadOnlyList<ExpenseSplit> splits;

            try
            {
                if (request.SplitMode == ExpenseSplitMode.Exact)
                {
                    var exactMap = (request.ExactSplits ?? [])
                        .GroupBy(x => x.ParticipantId)
                        .ToDictionary(g => g.Key, g => g.Sum(x => x.OwedAmountInCents));

                    if (exactMap.Keys.Any(id => group.Participants.All(p => p.Id != id)))
                    {
                        return Results.BadRequest(new { error = "All split participants must belong to this group." });
                    }

                    splits = splitCalculator.CreateValidatedExactSplits(expenseId, request.AmountInCents, exactMap);
                }
                else
                {
                    var involvedIds = request.InvolvedParticipantIds is { Count: > 0 }
                        ? request.InvolvedParticipantIds.ToHashSet()
                        : group.Participants.Select(p => p.Id).ToHashSet();

                    var involvedParticipants = group.Participants
                        .Where(p => involvedIds.Contains(p.Id))
                        .ToList();

                    if (involvedParticipants.Count == 0)
                    {
                        return Results.BadRequest(new { error = "Select at least one valid participant to split with." });
                    }

                    splits = splitCalculator.CalculateEqualSplits(
                        expenseId,
                        request.AmountInCents,
                        request.PaidByParticipantId,
                        involvedParticipants);
                }
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new { error = ex.Message });
            }

            var expense = new Expense
            {
                Id = expenseId,
                GroupId = group.Id,
                Description = description,
                AmountInCents = request.AmountInCents,
                PaidByParticipantId = request.PaidByParticipantId,
                Date = request.Date ?? DateTimeOffset.UtcNow,
                SplitMode = request.SplitMode,
                Splits = [.. splits]
            };

            db.Expenses.Add(expense);
            group.Expenses.Add(expense);
            await db.SaveChangesAsync(ct);

            return Results.Created($"/api/groups/{group.PublicSlug}", mapper.MapGroupDetail(group));
        });

        api.MapDelete("/groups/{slug}/expenses/{expenseId:guid}", async (
            string slug,
            Guid expenseId,
            SplitWhyDbContext db,
            GroupMappingService mapper,
            CancellationToken ct) =>
        {
            var group = await LoadGroupBySlugAsync(db, slug, ct);
            if (group is null)
            {
                return Results.NotFound(new { error = "Group not found." });
            }

            var expense = group.Expenses.FirstOrDefault(e => e.Id == expenseId);
            if (expense is null)
            {
                return Results.NotFound(new { error = "Expense not found." });
            }

            db.Expenses.Remove(expense);
            group.Expenses.Remove(expense);
            await db.SaveChangesAsync(ct);

            return Results.Ok(mapper.MapGroupDetail(group));
        });

        api.MapGet("/groups/{slug}/settlement", async (
            string slug,
            SplitWhyDbContext db,
            IDebtSimplifier debtSimplifier,
            CancellationToken ct) =>
        {
            var group = await LoadGroupBySlugAsync(db, slug, ct);
            return group is null
                ? Results.NotFound(new { error = "Group not found." })
                : Results.Ok(debtSimplifier.CalculateSettlement(group.Participants, group.Expenses, group.Currency));
        });

        return app;
    }

    private static Task<Group?> LoadGroupBySlugAsync(SplitWhyDbContext db, string slug, CancellationToken ct)
    {
        return db.Groups
            .Include(g => g.Participants)
            .Include(g => g.Expenses)
                .ThenInclude(e => e.Splits)
            .AsSplitQuery()
            .FirstOrDefaultAsync(g => g.PublicSlug == slug, ct);
    }
}

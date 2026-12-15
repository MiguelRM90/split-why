using Microsoft.AspNetCore.Http.HttpResults;
using SplitWhy.Api.Contracts;
using SplitWhy.Api.Services;

namespace SplitWhy.Api.Endpoints;

public static class ExpenseEndpoints
{
    public static RouteGroupBuilder MapExpenseEndpoints(this RouteGroupBuilder api)
    {
        var group = api.MapGroup("/groups/{slug}/expenses").WithTags("Expenses");

        group.MapPost("/", AddExpenseAsync)
            .WithName("AddExpense")
            .WithSummary("Records an equal or exact-amount expense in a group.")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapDelete("/{expenseId:guid}", DeleteExpenseAsync)
            .WithName("DeleteExpense")
            .WithSummary("Deletes an expense from a group and recalculates settlement.")
            .ProducesProblem(StatusCodes.Status404NotFound);

        return api;
    }

    private static async Task<Results<Created<GroupDetailDto>, ProblemHttpResult>> AddExpenseAsync(
        string slug,
        CreateExpenseRequest request,
        IGroupService groupService,
        CancellationToken ct)
    {
        var result = await groupService.AddExpenseAsync(slug, request, ct);
        return result.IsSuccess
            ? TypedResults.Created($"/api/groups/{result.Value.PublicSlug}", result.Value)
            : ApiProblemResults.ToProblem(result.Error);
    }

    private static async Task<Results<Ok<GroupDetailDto>, ProblemHttpResult>> DeleteExpenseAsync(
        string slug,
        Guid expenseId,
        IGroupService groupService,
        CancellationToken ct)
    {
        var result = await groupService.DeleteExpenseAsync(slug, expenseId, ct);
        return result.IsSuccess
            ? TypedResults.Ok(result.Value)
            : ApiProblemResults.ToProblem(result.Error);
    }
}

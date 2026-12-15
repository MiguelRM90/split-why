using Microsoft.AspNetCore.Http.HttpResults;
using SplitWhy.Api.Contracts;
using SplitWhy.Api.Services;
using SplitWhy.Core.Models;

namespace SplitWhy.Api.Endpoints;

public static class GroupEndpoints
{
    public static RouteGroupBuilder MapGroupEndpoints(this RouteGroupBuilder api)
    {
        var group = api.MapGroup("/groups").WithTags("Groups");

        group.MapPost("/", CreateGroupAsync)
            .WithName("CreateGroup")
            .WithSummary("Creates a new expense-sharing group with initial participants.")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapGet("/{slug}", GetGroupAsync)
            .WithName("GetGroupBySlug")
            .WithSummary("Retrieves group details, participants, expenses, and explainable settlement plan.")
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/{slug}/settlement", GetSettlementAsync)
            .WithName("GetGroupSettlement")
            .WithSummary("Calculates the traceable debt simplification plan for a group.")
            .ProducesProblem(StatusCodes.Status404NotFound);

        return api;
    }

    private static async Task<Results<Created<GroupDetailDto>, ProblemHttpResult>> CreateGroupAsync(
        CreateGroupRequest request,
        IGroupService groupService,
        CancellationToken ct)
    {
        var result = await groupService.CreateGroupAsync(request, ct);
        return result.IsSuccess
            ? TypedResults.Created($"/api/groups/{result.Value.PublicSlug}", result.Value)
            : ApiProblemResults.ToProblem(result.Error);
    }

    private static async Task<Results<Ok<GroupDetailDto>, ProblemHttpResult>> GetGroupAsync(
        string slug,
        IGroupService groupService,
        CancellationToken ct)
    {
        var result = await groupService.GetGroupBySlugAsync(slug, ct);
        return result.IsSuccess
            ? TypedResults.Ok(result.Value)
            : ApiProblemResults.ToProblem(result.Error);
    }

    private static async Task<Results<Ok<SettlementPlan>, ProblemHttpResult>> GetSettlementAsync(
        string slug,
        IGroupService groupService,
        CancellationToken ct)
    {
        var result = await groupService.GetSettlementAsync(slug, ct);
        return result.IsSuccess
            ? TypedResults.Ok(result.Value)
            : ApiProblemResults.ToProblem(result.Error);
    }
}

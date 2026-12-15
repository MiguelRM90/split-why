using Microsoft.AspNetCore.Http.HttpResults;
using SplitWhy.Api.Contracts;
using SplitWhy.Api.Services;

namespace SplitWhy.Api.Endpoints;

public static class ParticipantEndpoints
{
    public static RouteGroupBuilder MapParticipantEndpoints(this RouteGroupBuilder api)
    {
        var group = api.MapGroup("/groups/{slug}/participants").WithTags("Participants");

        group.MapPost("/", AddParticipantAsync)
            .WithName("AddParticipant")
            .WithSummary("Adds a participant to an existing group.")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapDelete("/{participantId:guid}", RemoveParticipantAsync)
            .WithName("RemoveParticipant")
            .WithSummary("Removes an unreferenced participant from a group.")
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        return api;
    }

    private static async Task<Results<Created<GroupDetailDto>, ProblemHttpResult>> AddParticipantAsync(
        string slug,
        AddParticipantRequest request,
        IGroupService groupService,
        CancellationToken ct)
    {
        var result = await groupService.AddParticipantAsync(slug, request, ct);
        return result.IsSuccess
            ? TypedResults.Created($"/api/groups/{result.Value.PublicSlug}", result.Value)
            : ApiProblemResults.ToProblem(result.Error);
    }

    private static async Task<Results<Ok<GroupDetailDto>, ProblemHttpResult>> RemoveParticipantAsync(
        string slug,
        Guid participantId,
        IGroupService groupService,
        CancellationToken ct)
    {
        var result = await groupService.RemoveParticipantAsync(slug, participantId, ct);
        return result.IsSuccess
            ? TypedResults.Ok(result.Value)
            : ApiProblemResults.ToProblem(result.Error);
    }
}

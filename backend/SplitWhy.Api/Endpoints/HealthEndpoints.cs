using Microsoft.AspNetCore.Http.HttpResults;
using SplitWhy.Api.Contracts;

namespace SplitWhy.Api.Endpoints;

public static class HealthEndpoints
{
    public static RouteGroupBuilder MapHealthEndpoints(this RouteGroupBuilder api, string databaseProvider)
    {
        var group = api.MapGroup("/health").WithTags("Health");

        group.MapGet("/", Ok<HealthResponseDto> () =>
                TypedResults.Ok(new HealthResponseDto("ok", "SplitWhy.Api", databaseProvider)))
            .WithName("GetHealth")
            .WithSummary("Returns API health and active database provider.");

        return api;
    }
}

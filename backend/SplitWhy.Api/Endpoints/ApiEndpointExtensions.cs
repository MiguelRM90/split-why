namespace SplitWhy.Api.Endpoints;

public static class ApiEndpointExtensions
{
    public static IEndpointRouteBuilder MapSplitWhyApi(this IEndpointRouteBuilder app, string databaseProvider)
    {
        var api = app.MapGroup("/api");

        api.MapHealthEndpoints(databaseProvider);
        api.MapGroupEndpoints();
        api.MapParticipantEndpoints();
        api.MapExpenseEndpoints();

        return app;
    }
}

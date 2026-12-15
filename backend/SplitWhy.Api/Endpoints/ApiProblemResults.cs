using Microsoft.AspNetCore.Http.HttpResults;
using SplitWhy.Api.Services;

namespace SplitWhy.Api.Endpoints;

internal static class ApiProblemResults
{
    public static ProblemHttpResult ToProblem(ServiceError error)
    {
        var (statusCode, title) = error.Kind switch
        {
            ServiceErrorKind.NotFound => (StatusCodes.Status404NotFound, "Resource Not Found"),
            ServiceErrorKind.Conflict => (StatusCodes.Status409Conflict, "Conflict"),
            _ => (StatusCodes.Status400BadRequest, "Bad Request")
        };

        return TypedResults.Problem(
            detail: error.Message,
            statusCode: statusCode,
            title: title,
            extensions: new Dictionary<string, object?>
            {
                ["error"] = error.Message
            });
    }
}

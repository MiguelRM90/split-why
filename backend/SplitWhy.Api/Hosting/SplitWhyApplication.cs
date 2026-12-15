using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Scalar.AspNetCore;
using SplitWhy.Api.Data;
using SplitWhy.Api.Endpoints;
using SplitWhy.Api.Services;
using SplitWhy.Core.Services;

namespace SplitWhy.Api.Hosting;

public static class SplitWhyApplication
{
    private const string CorsPolicyName = "AllowFrontend";

    public static async Task<WebApplication> CreateAsync(string[] args, CancellationToken ct = default)
    {
        var builder = WebApplication.CreateBuilder(args);

        var port = Environment.GetEnvironmentVariable("PORT");
        if (string.IsNullOrWhiteSpace(builder.Configuration["urls"]) && !string.IsNullOrWhiteSpace(port))
        {
            builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
        }

        builder.Services.ConfigureHttpJsonOptions(options =>
        {
            options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
            options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
        });

        builder.Services.AddProblemDetails(options =>
        {
            options.CustomizeProblemDetails = ctx =>
            {
                var fallbackMessage = ctx.ProblemDetails.Detail ?? ctx.ProblemDetails.Title ?? "Request failed.";
                ctx.ProblemDetails.Extensions.TryAdd("error", fallbackMessage);
            };
        });

        builder.Services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
            options.KnownIPNetworks.Clear();
            options.KnownProxies.Clear();
        });

        var rawConnectionString = builder.Configuration.GetConnectionString("DefaultConnection")
            ?? Environment.GetEnvironmentVariable("DATABASE_URL");

        var databaseProvider = "InMemory";
        if (!string.IsNullOrWhiteSpace(rawConnectionString))
        {
            var npgsqlConnection = PostgresConnectionStringNormalizer.Normalize(rawConnectionString);
            builder.Services.AddDbContext<SplitWhyDbContext>(options => options.UseNpgsql(npgsqlConnection));
            databaseProvider = "PostgreSQL";
        }
        else
        {
            var inMemoryName = builder.Configuration["Database:InMemoryName"] ?? "SplitWhyDev";
            builder.Services.AddDbContext<SplitWhyDbContext>(options => options.UseInMemoryDatabase(inMemoryName));
        }

        builder.Services.AddSingleton(TimeProvider.System);
        builder.Services.AddSingleton<ISlugGenerator, SlugGenerator>();
        builder.Services.AddSingleton<IExpenseSplitCalculator, ExpenseSplitCalculator>();
        builder.Services.AddSingleton<IDebtSimplifier, ExplainableDebtSimplifier>();
        builder.Services.AddSingleton<IGroupMapper, GroupMapper>();
        builder.Services.AddScoped<IGroupService, GroupService>();

        var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
            ?? ["http://localhost:4200", "http://127.0.0.1:4200"];

        builder.Services.AddCors(options =>
        {
            options.AddPolicy(CorsPolicyName, policy =>
            {
                policy.WithOrigins(allowedOrigins)
                    .AllowAnyHeader()
                    .AllowAnyMethod();
            });
        });

        builder.Services.AddOpenApi(options =>
        {
            options.AddDocumentTransformer((document, _, _) =>
            {
                document.Info.Title = "SplitWhy API";
                document.Info.Version = "v1";
                document.Info.Description =
                    "Explainable group expense splitting and traceable debt simplification API.";
                return Task.CompletedTask;
            });
        });

        var app = builder.Build();

        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SplitWhyDbContext>();
            await db.Database.EnsureCreatedAsync(ct);
        }

        app.UseForwardedHeaders();
        app.UseExceptionHandler();
        app.UseStatusCodePages();
        app.UseCors(CorsPolicyName);

        app.MapOpenApi();
        app.MapScalarApiReference();
        app.MapSplitWhyApi(databaseProvider);

        return app;
    }
}

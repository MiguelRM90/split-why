using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Scalar.AspNetCore;
using SplitWhy.Api.Data;
using SplitWhy.Api.Endpoints;
using SplitWhy.Api.Services;
using SplitWhy.Core.Services;

var builder = WebApplication.CreateBuilder(args);

var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(port))
{
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
}

builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

var rawConnectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? Environment.GetEnvironmentVariable("DATABASE_URL");

var databaseProvider = "InMemory";
if (!string.IsNullOrWhiteSpace(rawConnectionString))
{
    var npgsqlConnection = NormalizePostgresConnectionString(rawConnectionString);
    builder.Services.AddDbContext<SplitWhyDbContext>(options => options.UseNpgsql(npgsqlConnection));
    databaseProvider = "PostgreSQL";
}
else
{
    builder.Services.AddDbContext<SplitWhyDbContext>(options => options.UseInMemoryDatabase("SplitWhyDev"));
}

builder.Services.AddSingleton<ExpenseSplitCalculator>();
builder.Services.AddSingleton<IDebtSimplifier, ExplainableDebtSimplifier>();
builder.Services.AddScoped<GroupMappingService>();

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:4200", "http://127.0.0.1:4200"];

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

builder.Services.AddOpenApi();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<SplitWhyDbContext>();
    db.Database.EnsureCreated();
}

app.UseCors("AllowFrontend");
app.MapOpenApi();
app.MapScalarApiReference();
app.MapSplitWhyEndpoints(databaseProvider);

app.Run();

static string NormalizePostgresConnectionString(string connectionString)
{
    if (!connectionString.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) &&
        !connectionString.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
    {
        return connectionString;
    }

    var uri = new Uri(connectionString);
    var userInfo = uri.UserInfo.Split(':', 2);
    var builder = new NpgsqlConnectionStringBuilder
    {
        Host = uri.Host,
        Port = uri.Port > 0 ? uri.Port : 5432,
        Database = uri.AbsolutePath.TrimStart('/'),
        Username = Uri.UnescapeDataString(userInfo[0]),
        Password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : string.Empty,
        SslMode = SslMode.Require
    };

    return builder.ConnectionString;
}

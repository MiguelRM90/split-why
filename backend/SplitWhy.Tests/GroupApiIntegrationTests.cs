using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.Extensions.DependencyInjection;
using SplitWhy.Api.Contracts;
using SplitWhy.Api.Hosting;
using SplitWhy.Core.Entities;

namespace SplitWhy.Tests;

public sealed class GroupApiIntegrationTests
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Converters = { new JsonStringEnumConverter() }
    };

    [Fact]
    public async Task HealthAndOpenApiEndpoints_ReturnOkAndValidDocument()
    {
        await using var host = await TestApiHost.StartAsync();

        var healthResponse = await host.Client.GetAsync("/api/health");
        Assert.Equal(HttpStatusCode.OK, healthResponse.StatusCode);

        var health = await healthResponse.Content.ReadFromJsonAsync<HealthResponseDto>(JsonOptions);
        Assert.NotNull(health);
        Assert.Equal("ok", health.Status);
        Assert.Equal("SplitWhy.Api", health.Service);
        Assert.Equal("InMemory", health.DatabaseProvider);

        var openApiResponse = await host.Client.GetAsync("/openapi/v1.json");
        Assert.Equal(HttpStatusCode.OK, openApiResponse.StatusCode);
        var openApiJson = await openApiResponse.Content.ReadAsStringAsync();
        Assert.Contains("SplitWhy API", openApiJson, StringComparison.Ordinal);
    }

    [Fact]
    public async Task CreateGroup_InvalidInputs_ReturnProblemDetailsWithErrorExtension()
    {
        await using var host = await TestApiHost.StartAsync();

        var invalidRequests = new[]
        {
            new CreateGroupRequest("", "EUR", ["Ana", "Luis"]),
            new CreateGroupRequest(new string('X', 121), "EUR", ["Ana", "Luis"]),
            new CreateGroupRequest("Trip", "EURO", ["Ana", "Luis"]),
            new CreateGroupRequest("Trip", "EUR", ["Ana", "ana"])
        };

        foreach (var payload in invalidRequests)
        {
            var response = await host.Client.PostAsJsonAsync("/api/groups", payload, JsonOptions);
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

            using var json = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync());
            Assert.Equal(400, json.RootElement.GetProperty("status").GetInt32());
            Assert.False(string.IsNullOrWhiteSpace(json.RootElement.GetProperty("error").GetString()));
        }
    }

    [Fact]
    public async Task AddParticipant_CreatesWithoutTrackerDuplicationAndEnforcesConflict()
    {
        await using var host = await TestApiHost.StartAsync();
        var created = await CreateSampleGroupAsync(host.Client);

        var addResponse = await host.Client.PostAsJsonAsync(
            $"/api/groups/{created.PublicSlug}/participants",
            new AddParticipantRequest("Marta"),
            JsonOptions);

        Assert.Equal(HttpStatusCode.Created, addResponse.StatusCode);
        var updated = await addResponse.Content.ReadFromJsonAsync<GroupDetailDto>(JsonOptions);
        Assert.NotNull(updated);
        Assert.Equal(3, updated.Participants.Count);
        Assert.Equal(["Ana", "Luis", "Marta"], updated.Participants.Select(p => p.Name).ToArray());

        var duplicateResponse = await host.Client.PostAsJsonAsync(
            $"/api/groups/{created.PublicSlug}/participants",
            new AddParticipantRequest("marta"),
            JsonOptions);

        Assert.Equal(HttpStatusCode.Conflict, duplicateResponse.StatusCode);
    }

    [Fact]
    public async Task AddExpense_CreatesSingleExpenseAndRejectsInvalidSplitPayloads()
    {
        await using var host = await TestApiHost.StartAsync();
        var group = await CreateSampleGroupAsync(host.Client);
        var ana = group.Participants.Single(p => p.Name == "Ana");
        var luis = group.Participants.Single(p => p.Name == "Luis");

        var equalResponse = await host.Client.PostAsJsonAsync(
            $"/api/groups/{group.PublicSlug}/expenses",
            new CreateExpenseRequest(
                Description: "Dinner",
                AmountInCents: 1000,
                PaidByParticipantId: ana.Id,
                SplitMode: ExpenseSplitMode.Equal,
                InvolvedParticipantIds: [ana.Id, luis.Id],
                ExactSplits: null,
                Date: null),
            JsonOptions);

        Assert.Equal(HttpStatusCode.Created, equalResponse.StatusCode);
        var afterEqual = await equalResponse.Content.ReadFromJsonAsync<GroupDetailDto>(JsonOptions);
        Assert.NotNull(afterEqual);
        var expense = Assert.Single(afterEqual.Expenses);
        Assert.Equal(1000, expense.AmountInCents);
        Assert.Equal(1000, afterEqual.Settlement.TotalExpensesInCents);
        Assert.Equal(1, afterEqual.Settlement.ExpenseCount);

        // Foreign participant ID in Equal mode must return 400 Bad Request.
        var foreignParticipantResponse = await host.Client.PostAsJsonAsync(
            $"/api/groups/{group.PublicSlug}/expenses",
            new CreateExpenseRequest(
                Description: "Taxi",
                AmountInCents: 500,
                PaidByParticipantId: ana.Id,
                SplitMode: ExpenseSplitMode.Equal,
                InvolvedParticipantIds: [ana.Id, Guid.NewGuid()],
                ExactSplits: null,
                Date: null),
            JsonOptions);
        Assert.Equal(HttpStatusCode.BadRequest, foreignParticipantResponse.StatusCode);

        // Negative exact split entry even if another duplicate entry offsets it must return 400 Bad Request.
        var negativeExactResponse = await host.Client.PostAsJsonAsync(
            $"/api/groups/{group.PublicSlug}/expenses",
            new CreateExpenseRequest(
                Description: "Snacks",
                AmountInCents: 500,
                PaidByParticipantId: ana.Id,
                SplitMode: ExpenseSplitMode.Exact,
                InvolvedParticipantIds: null,
                ExactSplits:
                [
                    new ExactSplitInput(ana.Id, 700),
                    new ExactSplitInput(luis.Id, -200),
                    new ExactSplitInput(luis.Id, 0)
                ],
                Date: null),
            JsonOptions);
        Assert.Equal(HttpStatusCode.BadRequest, negativeExactResponse.StatusCode);

        // Undefined enum integer must be rejected instead of falling back to Equal.
        var undefinedEnumResponse = await host.Client.PostAsJsonAsync(
            $"/api/groups/{group.PublicSlug}/expenses",
            new
            {
                description = "Invalid mode",
                amountInCents = 500,
                paidByParticipantId = ana.Id,
                splitMode = 999
            },
            JsonOptions);
        Assert.Equal(HttpStatusCode.BadRequest, undefinedEnumResponse.StatusCode);
    }

    [Fact]
    public async Task RemoveParticipantAndDeleteExpense_EnforceGuardsAndRecalculateSettlement()
    {
        await using var host = await TestApiHost.StartAsync();
        var group = await CreateSampleGroupAsync(host.Client);

        var addMarta = await host.Client.PostAsJsonAsync(
            $"/api/groups/{group.PublicSlug}/participants",
            new AddParticipantRequest("Marta"),
            JsonOptions);
        group = (await addMarta.Content.ReadFromJsonAsync<GroupDetailDto>(JsonOptions))!;

        var ana = group.Participants.Single(p => p.Name == "Ana");
        var luis = group.Participants.Single(p => p.Name == "Luis");
        var marta = group.Participants.Single(p => p.Name == "Marta");

        // 1-cent equal split across 3 participants: Ana (payer) owes 1 cent, Luis & Marta owe 0 cents.
        var addExpense = await host.Client.PostAsJsonAsync(
            $"/api/groups/{group.PublicSlug}/expenses",
            new CreateExpenseRequest(
                Description: "Penny test",
                AmountInCents: 1,
                PaidByParticipantId: ana.Id,
                SplitMode: ExpenseSplitMode.Equal,
                InvolvedParticipantIds: [ana.Id, luis.Id, marta.Id],
                ExactSplits: null,
                Date: null),
            JsonOptions);
        Assert.Equal(HttpStatusCode.Created, addExpense.StatusCode);
        group = (await addExpense.Content.ReadFromJsonAsync<GroupDetailDto>(JsonOptions))!;

        // Ana is payer -> 409 Conflict.
        var deleteAna = await host.Client.DeleteAsync($"/api/groups/{group.PublicSlug}/participants/{ana.Id}");
        Assert.Equal(HttpStatusCode.Conflict, deleteAna.StatusCode);

        // Marta owes 0 cents -> allowed to delete cleanly.
        var deleteMarta = await host.Client.DeleteAsync($"/api/groups/{group.PublicSlug}/participants/{marta.Id}");
        Assert.Equal(HttpStatusCode.OK, deleteMarta.StatusCode);
        var afterDeleteMarta = await deleteMarta.Content.ReadFromJsonAsync<GroupDetailDto>(JsonOptions);
        Assert.NotNull(afterDeleteMarta);
        Assert.Equal(2, afterDeleteMarta.Participants.Count);

        // Delete the expense and verify settlement resets to 0.
        var expenseId = afterDeleteMarta.Expenses.Single().Id;
        var deleteExpense = await host.Client.DeleteAsync($"/api/groups/{group.PublicSlug}/expenses/{expenseId}");
        Assert.Equal(HttpStatusCode.OK, deleteExpense.StatusCode);
        var afterDeleteExpense = await deleteExpense.Content.ReadFromJsonAsync<GroupDetailDto>(JsonOptions);
        Assert.NotNull(afterDeleteExpense);
        Assert.Empty(afterDeleteExpense.Expenses);
        Assert.Equal(0, afterDeleteExpense.Settlement.TotalExpensesInCents);

        var settlementResponse = await host.Client.GetAsync($"/api/groups/{group.PublicSlug}/settlement");
        Assert.Equal(HttpStatusCode.OK, settlementResponse.StatusCode);
    }

    private static async Task<GroupDetailDto> CreateSampleGroupAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync(
            "/api/groups",
            new CreateGroupRequest("Weekend Trip", "EUR", ["Ana", "Luis"]),
            JsonOptions);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.NotNull(response.Headers.Location);

        var dto = await response.Content.ReadFromJsonAsync<GroupDetailDto>(JsonOptions);
        Assert.NotNull(dto);
        return dto;
    }

    private sealed class TestApiHost : IAsyncDisposable
    {
        private readonly Microsoft.AspNetCore.Builder.WebApplication _app;

        private TestApiHost(Microsoft.AspNetCore.Builder.WebApplication app, HttpClient client)
        {
            _app = app;
            Client = client;
        }

        public HttpClient Client { get; }

        public static async Task<TestApiHost> StartAsync()
        {
            var dbName = $"SplitWhyTest_{Guid.NewGuid():N}";
            var app = await SplitWhyApplication.CreateAsync([
                "--urls=http://127.0.0.1:0",
                $"--Database:InMemoryName={dbName}"
            ]);

            await app.StartAsync();
            var server = app.Services.GetRequiredService<IServer>();
            var addresses = server.Features.Get<IServerAddressesFeature>()!.Addresses;
            var baseUri = new Uri(addresses.First());

            return new TestApiHost(app, new HttpClient { BaseAddress = baseUri });
        }

        public async ValueTask DisposeAsync()
        {
            Client.Dispose();
            await _app.StopAsync();
            await _app.DisposeAsync();
        }
    }
}

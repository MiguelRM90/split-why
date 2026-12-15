# Backend Agent Guide (`backend/` — .NET 10)

This guide applies to all C# projects under `backend/`. Follow these rules alongside the root [AGENTS.md](../AGENTS.md).

---

## 1. Solution Structure & Dependency Boundaries

- **`Directory.Build.props`:** Centralizes `<TargetFramework>net10.0</TargetFramework>`, `<Nullable>enable</Nullable>`, `<ImplicitUsings>enable</ImplicitUsings>`, `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>`, and `<Deterministic>true</Deterministic>`.
- **`SplitWhy.Core` (`net10.0`):** Pure domain layer with **zero external NuGet dependencies** and one public type per file:
  - `DomainConstraints.cs`: Shared string length, participant count, currency, and safe monetary upper-bound constants.
  - `Entities/`: `Group`, `Participant`, `Expense`, `ExpenseSplit`, `ExpenseSplitMode`.
  - `Models/`: Immutable records `DebtEdge`, `ParticipantBalance`, `SimplificationStep`, `SettlementPlan`, and `SimplificationStepKind`.
  - `Services/`: `IExpenseSplitCalculator` / `ExpenseSplitCalculator`, `IDebtSimplifier` / `ExplainableDebtSimplifier`, `ISlugGenerator` / `SlugGenerator`, `MoneyFormatter`.
- **`SplitWhy.Api` (`net10.0`):** ASP.NET Core Minimal API host referencing `SplitWhy.Core`:
  - `Contracts/`: Request/response DTO records (`CreateGroupRequest`, `AddParticipantRequest`, `ExactSplitInput`, `CreateExpenseRequest`, `ParticipantDto`, `ExpenseSplitDto`, `ExpenseDto`, `GroupDetailDto`, `HealthResponseDto`).
  - `Data/`: `SplitWhyDbContext` (EF Core with relational FKs and indexes) and `PostgresConnectionStringNormalizer`.
  - `Endpoints/`: Modular `TypedResults` endpoint mappers (`ApiEndpointExtensions`, `ApiProblemResults`, `HealthEndpoints`, `GroupEndpoints`, `ParticipantEndpoints`, `ExpenseEndpoints`).
  - `Hosting/`: `SplitWhyApplication` (`CreateAsync`) configuring JSON options, RFC 9457 `ProblemDetails`, `ForwardedHeaders`, dual EF Core providers, CORS, and OpenAPI/Scalar.
  - `Services/`: `IGroupService` / `GroupService`, `IGroupMapper` / `GroupMapper`, and `ServiceResult<T>`.
- **`SplitWhy.Tests` (`net10.0`):** `xUnit` test project referencing `SplitWhy.Core` and `SplitWhy.Api` (domain unit tests + end-to-end Kestrel integration tests).

---

## 2. Compiler & Coding Standards

- Keep one public type per file matching the file name, with file-scoped namespaces.
- Avoid introducing compiler warnings, unused variables, or non-nullable suppression hacks (`!`) without clear structural justification.
- Keep `SplitWhy.Core` free of ASP.NET, EF Core, or serialization dependencies.

---

## 3. API, Persistence & Hosting Conventions (`SplitWhy.Api`)

- **Dual EF Core Provider (`Hosting/SplitWhyApplication.cs`):**
  - Uses `Npgsql` (`UseNpgsql`) when `ConnectionStrings:DefaultConnection` or `DATABASE_URL` (`postgres://` / `postgresql://` URIs normalized via `PostgresConnectionStringNormalizer`) is configured.
  - Falls back automatically to `UseInMemoryDatabase` (`Database:InMemoryName` or `"SplitWhyDev"`) when no connection string is provided so local development and isolated integration tests work with zero database setup.
- **JSON Serialization & Errors:** `JsonNamingPolicy.CamelCase` + `JsonStringEnumConverter` (enums serialize as strings matching TypeScript union types `'Equal' | 'Exact'`, `'MutualOffset' | 'TransitiveElimination' | 'GreedyConsolidation'`). Errors return RFC 9457 `ProblemDetails` with an `"error"` extension field for frontend compatibility.
- **Container & PaaS Hosting:** `SplitWhyApplication` binds `http://0.0.0.0:{PORT}` when `PORT` is set (and `--urls` is omitted); `backend/Dockerfile` provides a multi-stage `.NET 10` non-root container defaulting to `PORT=8080`.
- **API Documentation:** OpenAPI (`app.MapOpenApi()`) + Scalar UI (`app.MapScalarApiReference()` at `/scalar/v1`) with `TypedResults` schemas and `.ProducesProblem(...)` metadata.
- **Participant Deletion Guard:** Never delete a participant referenced as `PaidByParticipantId` or with `OwedAmountInCents > 0` in any expense; return `409 Conflict`. Clean up `0`-cent `ExpenseSplit` rows before deleting an unreferenced participant.

---

## 4. Testing Rules (`SplitWhy.Tests`)

Every change to `SplitWhy.Core` or `SplitWhy.Api` must maintain or expand `xUnit` coverage for:
- Exact cent sums (`splits.Sum(s => s.OwedAmountInCents) == amountInCents`) and safe monetary bounds.
- Deterministic remainder ordering regardless of input participant order.
- Mutual offsets (partial and total cancellation), transitive intermediary removal, 3-way cycles reducing to zero, and 2x2 bipartite `GreedyConsolidation`.
- Net-balance conservation: for every participant, `received - sent == NetBalanceInCents`.
- End-to-end HTTP endpoint contracts (`201 Created`, `200 OK`, RFC 9457 `400`/`404`/`409` `ProblemDetails`, and EF Core change-tracker integrity).

### Commands
```bash
dotnet build backend/SplitWhy.sln -c Release
dotnet test backend/SplitWhy.sln -c Release
dotnet run --project backend/SplitWhy.Api --urls http://localhost:5080
```

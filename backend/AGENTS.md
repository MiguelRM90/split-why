# Backend Agent Guide (`backend/` — .NET 10)

This guide applies to all C# projects under `backend/`. Follow these rules alongside the root [AGENTS.md](../AGENTS.md).

---

## 1. Solution Structure & Dependency Boundaries

- **`SplitWhy.Core` (`net10.0`):** Pure domain layer with **zero external NuGet dependencies**.
  - `Entities/`: `Group`, `Participant`, `Expense`, `ExpenseSplit`, `ExpenseSplitMode`.
  - `Models/`: Immutable records `DebtEdge`, `ParticipantBalance`, `SimplificationStep`, `SettlementPlan`, and `SimplificationStepKind`.
  - `Services/`: `ExpenseSplitCalculator`, `IDebtSimplifier`, `ExplainableDebtSimplifier`, `MoneyFormatter`.
- **`SplitWhy.Api` (`net10.0`):** ASP.NET Core Minimal API host referencing `SplitWhy.Core`.
  - `Contracts/`: Request/response DTO records (`GroupContracts.cs`).
  - `Data/`: `SplitWhyDbContext` (EF Core) and `SlugGenerator` (cryptographic URL-safe slugs via `RandomNumberGenerator`).
  - `Endpoints/`: `GroupEndpoints.MapSplitWhyEndpoints()`.
  - `Services/`: `GroupMappingService`.
- **`SplitWhy.Tests` (`net10.0`):** `xUnit` test project referencing `SplitWhy.Core`.

---

## 2. Compiler & Coding Standards

- All projects enforce `<TargetFramework>net10.0</TargetFramework>`, `<Nullable>enable</Nullable>`, `<ImplicitUsings>enable</ImplicitUsings>`, and **`<TreatWarningsAsErrors>true</TreatWarningsAsErrors>`**.
- Avoid introducing compiler warnings, unused variables, or non-nullable suppression hacks (`!`) without clear structural justification.
- Keep `SplitWhy.Core` free of ASP.NET, EF Core, or serialization dependencies.

---

## 3. API, Persistence & Hosting Conventions (`SplitWhy.Api`)

- **Dual EF Core Provider (`Program.cs`):**
  - Uses `Npgsql` (`UseNpgsql`) when `ConnectionStrings:DefaultConnection` or `DATABASE_URL` (`postgres://` / `postgresql://` URIs normalized via `NormalizePostgresConnectionString`) is configured.
  - Falls back automatically to `UseInMemoryDatabase("SplitWhyDev")` when no connection string is provided so local development works with zero database setup.
- **JSON Serialization:** `JsonNamingPolicy.CamelCase` + `JsonStringEnumConverter` (enums serialize as strings matching TypeScript union types `'Equal' | 'Exact'`, `'MutualOffset' | 'TransitiveElimination' | 'GreedyConsolidation'`).
- **Container & PaaS Hosting:** `Program.cs` binds `http://0.0.0.0:{PORT}` when `PORT` is set; `backend/Dockerfile` provides a multi-stage `.NET 10` non-root container defaulting to `PORT=8080`.
- **API Documentation:** OpenAPI (`app.MapOpenApi()`) + Scalar UI (`app.MapScalarApiReference()` at `/scalar/v1`).
- **Participant Deletion Guard:** Never delete a participant referenced as `PaidByParticipantId` or with `OwedAmountInCents > 0` in any expense; return `409 Conflict`.

---

## 4. Testing Rules (`SplitWhy.Tests`)

Every change to `SplitWhy.Core` must maintain or expand `xUnit` coverage for:
- Exact cent sums (`splits.Sum(s => s.OwedAmountInCents) == amountInCents`).
- Deterministic remainder ordering regardless of input participant order.
- Mutual offsets (partial and total cancellation), transitive intermediary removal, 3-way cycles reducing to zero, and 2x2 bipartite `GreedyConsolidation`.
- Net-balance conservation: for every participant, `received - sent == NetBalanceInCents`.

### Commands
```bash
dotnet build backend/SplitWhy.sln
dotnet test backend/SplitWhy.sln
dotnet run --project backend/SplitWhy.Api --urls http://localhost:5080
```

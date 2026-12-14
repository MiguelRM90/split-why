---
trigger: glob
globs: "**/backend/**"
description: .NET 10, SplitWhy.Core purity, integer-cent precision, Minimal APIs, EF Core dual-provider, and xUnit rules for backend files
---

# SplitWhy Backend Rules (`backend/`)

Apply these rules whenever creating, editing, or reviewing files under `backend/` (full guide: `backend/AGENTS.md`):

- **Target & Compiler Strictness:** Keep all projects on `net10.0` with `<Nullable>enable</Nullable>`, `<ImplicitUsings>enable</ImplicitUsings>`, and `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>`.
- **Domain Purity:** `SplitWhy.Core` must remain free of external NuGet, ASP.NET Core, and EF Core dependencies.
- **Integer-Cent Precision:** Never use `float` or `double` for monetary values. Store and compute all money in `long` cents (`AmountInCents`, `OwedAmountInCents`, `NetBalanceInCents`).
- **API & Persistence Conventions (`SplitWhy.Api`):**
  - Keep dual EF Core support: `Npgsql` when `ConnectionStrings:DefaultConnection` or `DATABASE_URL` is configured, and automatic `UseInMemoryDatabase("SplitWhyDev")` fallback otherwise.
  - Keep `JsonNamingPolicy.CamelCase` + `JsonStringEnumConverter` and `PORT` environment variable binding in `Program.cs`.
  - Generate non-sequential slugs via `SlugGenerator` (`RandomNumberGenerator`), and guard participant deletion (`409 Conflict`) when referenced by expenses.
- **Verify Before Finishing:** Run `dotnet build backend/SplitWhy.sln` and `dotnet test backend/SplitWhy.sln`.

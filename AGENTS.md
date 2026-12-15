# SplitWhy — Agent Instructions & Monorepo Guide

> **Tagline:** *Split group expenses without a black box: see exactly why you pay whom.*

This file is the root guide for coding agents working in **SplitWhy**. Specialized guides live in [backend/AGENTS.md](backend/AGENTS.md), [frontend/AGENTS.md](frontend/AGENTS.md), and scoped Antigravity rules under `.agents/rules/`.

---

## 1. Monorepo Map

```text
split-why/
├── .agents/rules/              # Antigravity glob & model-decision rules
├── .github/workflows/ci.yml    # GitHub Actions CI (.NET 10 + Angular 22)
├── backend/
│   ├── AGENTS.md               # .NET 10, EF Core, Scalar & xUnit rules
│   ├── Dockerfile              # Multi-stage .NET 10 container (Render / Koyeb)
│   ├── SplitWhy.sln
│   ├── SplitWhy.Core/          # Domain entities, cent splits, explainable simplifier (0 NuGet deps)
│   ├── SplitWhy.Api/           # Minimal APIs, EF Core (PostgreSQL / InMemory), Scalar OpenAPI
│   └── SplitWhy.Tests/         # xUnit unit tests
├── frontend/
│   ├── AGENTS.md               # Angular 22 PWA, pwa-ui-core & Signal rules
│   ├── ngsw-config.json        # Service Worker asset caching
│   ├── proxy.conf.json         # Dev proxy (/api -> http://localhost:5080)
│   ├── public/                 # manifest.webmanifest, icons, _headers, _redirects, og-preview
│   └── src/app/
│       ├── core/               # API DTO models, currency utils, static demo snapshots, repository & SEO services
│       ├── shared/             # Header wrapper, currency pipe, debt flow row
│       └── features/           # Home playground (/) and group workspace (/g/:slug)
├── AGENTS.md                   # This root guide
├── PROJECT_SPEC.md             # Full architecture & domain specification
└── README.md                   # Public repository overview & quickstart
```

---

## 2. Language & Code Standards

- **Chat & Explanations to User:** Respond in **Spanish**, unless the user explicitly asks for another language.
- **Code, UI, Comments & Docs:** All identifiers, types, UI copy, comments, docstrings, documentation, and commit messages must be in **English**.
- **Clean Code & SOLID:** Favor concise, single-responsibility functions/services, shallow nesting, DRY helpers, and clear naming.
- **Minimal Comments:** Keep code self-explanatory. Add brief comments only for non-obvious domain invariants, mathematical formulas, or edge cases.

---

## 3. Non-Negotiable Domain Invariants & Cross-Stack Parity

### 3.1. Exact Integer Cents
- Never use `float` or `double` for money anywhere in the codebase.
- Store and compute every amount in **integer cents**:
  - Backend (C#): `long` (`AmountInCents`, `OwedAmountInCents`, `NetBalanceInCents`).
  - Frontend (TypeScript): safe integer `number` (`Number.isSafeInteger`), parsed from user strings via `parseDecimalToCents()` in `frontend/src/app/core/utils/money-format.util.ts`.

### 3.2. Deterministic Remainder Cent Distribution
When splitting `amountInCents` equally across `count` distinct participants:
- `baseShare = floor(amountInCents / count)` and `remainder = amountInCents % count`.
- Order involved participants with **payer first** (if included in the split), followed by remaining participants sorted case-insensitively by `Name`, tie-broken by `Id`.
- The first `remainder` participants receive `baseShare + 1` and `HasRemainderCent = true` / `hasRemainderCent = true`; all others receive `baseShare`.

### 3.3. Two-Phase Explainable Debt Simplification Engine (Backend-Only)
`backend/SplitWhy.Core/Services/ExplainableDebtSimplifier.cs` (together with `ExpenseSplitCalculator.cs`) is the **single authoritative domain calculation engine** for the entire application:
1. **Phase 1 — Direct Debt Matrix:** Accumulate pairwise debts (`debtor -> creditor`) directly from recorded expense splits where `debtor != creditor`.
2. **Phase 2 — Traceable Graph Reduction:**
   - **Step A (`MutualOffset`):** Cancel the largest bidirectional overlap `min(matrix[i, j], matrix[j, i])` repeatedly until no mutual pairs remain.
   - **Step B (`TransitiveElimination`):** Eliminate the largest intermediary path `A -> B -> C` (`min(matrix[A, B], matrix[B, C])`), shifting debt directly from `A` to `C`, and loop back to Step A whenever a new mutual pair is created (e.g., 3-person cycles).
   - **Step C (`GreedyConsolidation`):** Match remaining net balances greedily (exact opposites first, then largest debtor-creditor pairs) and emit a `GreedyConsolidation` step **only if** greedy matching produces strictly fewer transfers than the remaining graph edges.

### 3.4. Cross-Stack Synchronization Rule
`backend/SplitWhy.Core` is the single source of truth for split calculations and debt simplification; **do not** duplicate calculation logic in TypeScript. The frontend only mirrors API DTO types (`backend/SplitWhy.Api/Contracts/GroupContracts.cs` ↔ `frontend/src/app/core/models/*.model.ts`) and money formatting/parsing (`MoneyFormatter.cs` ↔ `frontend/src/app/core/utils/money-format.util.ts`), while caching fetched `GroupDetail` responses in `localStorage` for offline read-only viewing. Any change to API DTO shapes or formatting **must** update both stacks and both test suites.

---

## 4. Browser Support Policy

Target **Baseline Widely Available** web platform features by default (such as CSS `light-dark()`, `:user-invalid` / `:user-valid`, `@container` queries). Adopt Newly or Limited Available features only when progressive enhancement applies cleanly or with a lightweight native fallback (`<= 20` lines, zero external polyfill dependencies).

---

## 5. Canonical Verification Commands

Run these commands from the repository root (`/home/roblesm6/Repos/split-why`):

```bash
# Backend (.NET 10)
dotnet build backend/SplitWhy.sln
dotnet test backend/SplitWhy.sln

# Frontend (Angular 22 PWA + pnpm)
pnpm --dir frontend run build
pnpm --dir frontend test --watch=false
```

For full architectural context, see [PROJECT_SPEC.md](PROJECT_SPEC.md).

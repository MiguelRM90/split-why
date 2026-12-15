# SplitWhy

> **Split group expenses without a black box: see exactly why you pay whom.**

**SplitWhy** is a free, open-source (MIT) Progressive Web App and `.NET 10` API for splitting shared group expenses across trips, dinners, and shared apartments—with zero mandatory sign-up.

Unlike black-box splitters that only output final payment instructions, SplitWhy traces **every intermediate debt cancellation and intermediary elimination step** visually so everyone in the group understands and trusts the final transfers.

---

## Key Capabilities

- **Explainable Debt Simplification Engine:** Step-by-step audit trail showing:
  1. **Mutual Offset (`A ↔ B`):** Cancels overlapping bilateral debts directly.
  2. **Transitive Intermediary Elimination (`A → B → C`):** Removes middlemen so `A` pays `C` directly.
  3. **Net-Balance Consolidation:** Consolidates remaining bipartite/complex graphs down to minimal transfers.
- **Exact Integer-Cent Monetary Precision:** Every amount is stored and calculated in integer cents (`long` in C#, safe integers + string-based decimal parsing in TypeScript). Remainder cents from indivisible splits (e.g. `€10.00 / 3`) are assigned deterministically and flagged with `+1¢ rounding`.
- **Installable Angular 22 PWA:** Built with Standalone Components, Signals, `ChangeDetectionStrategy.OnPush`, `@angular/service-worker`, and `pwa-ui-core` (Zero Tailwind CSS). Uses `SplitWhy.Api` as the single authoritative backend and caches fetched groups in `localStorage` for read-only offline viewing.
- **Zero-Friction Sharing & Privacy:** Private group links (`/g/:slug`) enforce `noindex, nofollow` via both edge HTTP headers (`X-Robots-Tag`) and dynamic meta tags, plus one-click **Copy WhatsApp Summary**.

---

## How the Explainable Engine Works

```mermaid
flowchart LR
    E["Recorded Expenses"] --> M["Phase 1: Direct Debt Matrix"]
    M --> A["Step A: Mutual Offset"]
    A --> B["Step B: Transitive Intermediary Removal"]
    B -->|New mutual pair?| A
    B --> C["Step C: Net Consolidation Check"]
    C --> F["Final Transfers + Step-by-Step Trace"]
```

---

## Technology Stack

| Layer | Stack | Notes |
| :--- | :--- | :--- |
| **Frontend** | Angular 22 + Signals + `pwa-ui-core` + `@angular/service-worker` | Static PWA build, zero Tailwind CSS, dark/light theme support |
| **Backend** | C# / .NET 10 Minimal APIs + Scalar OpenAPI | Multi-stage `Dockerfile`, `PORT` env binding |
| **Persistence** | Entity Framework Core 10 (`Npgsql` PostgreSQL / `InMemory` fallback) | Neon / Supabase ready; automatic `InMemory` dev mode |
| **Tests** | `xUnit` (`.NET 10`) + `Vitest` (`@angular/build:unit-test`) | Exact split, rounding, cycle cancellation, and balance-conservation tests |

---

## Monorepo Structure

```text
split-why/
├── .agents/rules/              # Scoped Antigravity rules (frontend, backend, parity)
├── .github/workflows/ci.yml    # GitHub Actions CI for backend & frontend
├── backend/
│   ├── AGENTS.md               # Backend agent conventions
│   ├── Dockerfile              # Multi-stage .NET 10 container (Render / Koyeb)
│   ├── SplitWhy.sln
│   ├── SplitWhy.Core/          # Domain entities, split calculator, explainable simplifier
│   ├── SplitWhy.Api/           # Minimal APIs, EF Core DbContext, Scalar OpenAPI docs
│   └── SplitWhy.Tests/         # xUnit tests for splits, rounding, and simplification
├── frontend/                   # Angular 22 PWA (linked to ../pwa-ui-core)
│   ├── AGENTS.md               # Frontend agent conventions
│   ├── public/                 # manifest.webmanifest, PWA icons, _headers, _redirects, og-preview
│   └── src/app/                # core/, shared/, features/home, features/group
├── AGENTS.md                   # Root monorepo agent instructions
└── PROJECT_SPEC.md             # Full architecture and domain specification
```

---

## Local Development

### Frontend (Angular 22 PWA + `pnpm`)

> Requires Node 24+, `pnpm`, and the sibling `../pwa-ui-core` repository.

```bash
pnpm --dir frontend install
pnpm --dir frontend start          # Serves http://localhost:4200 (proxies /api -> :5080)
pnpm --dir frontend test --watch=false
pnpm --dir frontend run build      # Production build + Service Worker (ngsw.json)
```

### Backend (.NET 10 API & xUnit)

> Requires the `.NET 10 SDK`. Runs immediately with zero database configuration using EF Core `InMemory`, or connects to PostgreSQL when `ConnectionStrings__DefaultConnection` or `DATABASE_URL` is set.

```bash
dotnet test backend/SplitWhy.sln
dotnet run --project backend/SplitWhy.Api --urls http://localhost:5080
```

Interactive OpenAPI documentation via **Scalar** is served at `/scalar/v1` when the API is running.

---

## Zero-Cost Cloud Deployment

- **Backend (Render / Koyeb):** Build `backend/Dockerfile` with `DATABASE_URL` pointing to **Neon** or **Supabase** PostgreSQL.
- **Frontend (Cloudflare Pages / Vercel):** Build `frontend/` (`pnpm run build`, output `frontend/dist/split-why-web/browser`). Both `_headers` / `_redirects` (Cloudflare) and `vercel.json` (Vercel) are pre-configured for SPA routing and `X-Robots-Tag: noindex, nofollow` on `/g/*`.

---

## License

MIT

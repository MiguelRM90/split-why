# SplitWhy — Project Specification & Architecture

> **Tagline:** *Split group expenses without a black box: see exactly why you pay whom.*

## 1. Vision & Value Proposition

**SplitWhy** is a free, open-source (MIT License), zero-friction web application (no mandatory sign-up in the MVP) for splitting expenses across trips, dinners, and shared apartments.

**Key Differentiator:** Beyond minimizing the total number of transfers required to settle a group, **SplitWhy** generates a **clear, visual, step-by-step explanation ("why?")** showing every intermediate debt cancellation and transitive simplification made by the engine—eliminating confusion and group disputes.

---

## 2. Technology Stack & Zero-Cost Hosting Strategy

| Layer | Technology | Zero-Cost Hosting | Key Notes |
| :--- | :--- | :--- | :--- |
| **Frontend** | Angular 22 (Standalone Components + Signals + `pwa-ui-core` + Service Worker) | **Cloudflare Pages** or **Vercel** | Static PWA build (`@angular/build:application`), zero Tailwind CSS, native CSS tokens, read-only offline cache. |
| **Backend** | C# / .NET 10 (Minimal APIs + EF Core + Scalar OpenAPI) | **Render** or **Koyeb** | Multi-stage `Dockerfile` listening on `PORT` environment variable. |
| **Database** | PostgreSQL | **Neon** or **Supabase** | Persistent free tiers; automatic EF Core `InMemory` fallback for zero-config local dev. |
| **CI / Tooling** | Monorepo (`backend/` + `frontend/`) + GitHub Actions | **GitHub** (MIT License) | Automated `.NET` unit tests (`xUnit`) and Angular build/tests on every PR. |

---

## 3. Monorepo Structure

```text
split-why/
├── .agents/
│   └── rules/                  # Antigravity glob & model-decision rules
├── .github/
│   └── workflows/
│       └── ci.yml              # CI: .NET 10 tests + Angular 22 build & tests
├── backend/
│   ├── AGENTS.md               # .NET 10, EF Core, Scalar & xUnit agent guide
│   ├── Dockerfile              # Multi-stage .NET 10 container for Render / Koyeb
│   ├── SplitWhy.sln
│   ├── SplitWhy.Core/          # Domain entities, cent-precision splits, explainable simplifier
│   ├── SplitWhy.Api/           # Minimal APIs (.NET 10), EF Core (Npgsql/InMemory), Scalar
│   └── SplitWhy.Tests/         # xUnit test suite for splits, rounding, and debt simplification
├── frontend/                   # Angular 22 PWA + pwa-ui-core (Zero Tailwind)
│   ├── AGENTS.md               # Angular 22 PWA, pwa-ui-core & Signal agent guide
│   ├── public/                 # manifest.webmanifest, icons, _headers, _redirects, og-preview
│   └── src/app/
│       ├── core/               # API DTO models, currency utils, static demo snapshots, repository & SEO services
│       ├── shared/             # Header wrapper, currency pipe, debt flow row
│       └── features/           # Landing playground (/) and group workspace (/g/:slug)
├── AGENTS.md                   # Root monorepo agent instructions & invariants
├── PROJECT_SPEC.md             # Architectural specification (English)
└── README.md                   # Open-source overview and quickstart guide
```

---

## 4. Indexing, Social Preview & Privacy Strategy

Instead of running a Node SSR server, **SplitWhy** deploys as an instant-load Static Angular 22 PWA paired with static `<head>` Open Graph tags and edge privacy headers:

1. **Open Graph (`og:`) & Twitter Cards:** Configured in `frontend/src/index.html` with a `1200x630` preview image (`/og-preview.png`) so LinkedIn Post Inspector, WhatsApp, and X render rich cards immediately.
2. **Group Route Privacy (`/g/{slug}`):**
   - Edge HTTP headers (`frontend/public/_headers` for Cloudflare Pages and `frontend/vercel.json` for Vercel) return `X-Robots-Tag: noindex, nofollow` for `/g/*`.
   - Angular's `SeoService` dynamically sets `<meta name="robots" content="noindex, nofollow">` on `/g/:slug` and `index, follow` on `/`.
   - Private group names and expenses are never injected into static Open Graph tags.
3. **Installable PWA & Read-Only Offline Cache:** `@angular/service-worker` (`ngsw-config.json`) caches the app shell, and `GroupRepositoryService` caches fetched `GroupDetail` snapshots in `localStorage` for offline read-only viewing (`syncMode = 'cached'`), while requiring an active `SplitWhy.Api` connection for creating or mutating shared groups.

---

## 5. Domain Design & Core Engine

### 5.1. Data Model (No-Account MVP)

Groups are accessed via a non-sequential, cryptographically generated `PublicSlug`.

- **Group:** `Id` (`Guid`), `PublicSlug` (`string`, unique), `Name`, `Currency` (default `"EUR"`), `CreatedAt`.
- **Participant:** `Id` (`Guid`), `GroupId` (`Guid`), `Name`.
- **Expense:** `Id` (`Guid`), `GroupId` (`Guid`), `Description`, `AmountInCents` (`long`), `PaidByParticipantId` (`Guid`), `Date`, `SplitMode` (`Equal` | `Exact`).
- **ExpenseSplit:** `Id` (`Guid`), `ExpenseId` (`Guid`), `ParticipantId` (`Guid`), `OwedAmountInCents` (`long`), `HasRemainderCent` (`bool`).

### 5.2. Monetary Precision Rules

- **Golden Rule:** Never use `float` or `double` for money. All storage and calculations use integer cents (`long` in C#, safe integer `number` in TypeScript; e.g., `€10.50` = `1050`).
- **Deterministic Remainder Distribution:** Dividing `1000` cents across 3 participants yields `333`, `333`, `333` with `1` remainder cent. The remainder cents are assigned deterministically—payer first (if included in the split), then remaining participants sorted case-insensitively by name (tie-broken by `Id`)—and marked with `HasRemainderCent = true`.
- **String-Safe Decimal Parsing (Frontend):** User decimal input is parsed directly from whole and fractional digit strings to avoid IEEE-754 representation drift.

### 5.3. Explainable Debt Simplification Engine (`SplitWhy.Core`)

Rather than jumping straight to net balances, the engine runs in two traceable phases:

1. **Phase 1 — Direct Debt Matrix:** Accumulate pairwise debts (`debtor -> creditor`) directly from each expense split where `debtor != creditor`.
2. **Phase 2 — Traceable Graph Reduction:**
   - **Step A (`MutualOffset`):** If `A` owes `B` `€20.00` and `B` owes `A` `€15.00`, cancel `€15.00` mutually and leave `A -> B €5.00`. Repeat until no bidirectional edges remain.
   - **Step B (`TransitiveElimination`):** If `A` owes `B` `€10.00` and `B` owes `C` `€10.00`, eliminate intermediary `B` for `€10.00` so `A` pays `C` directly. Loop back to Step A whenever new mutual pairs emerge (e.g., 3-person cycles).
   - **Step C (`GreedyConsolidation`):** If net-balance greedy matching yields strictly fewer transfers than the remaining graph edges (e.g., 2x2 bipartite crossed debts), record a consolidation step and emit the minimal transfer set.

Every step records `RemovedDebts`, `ResultingDebts`, `InvolvedParticipantIds`, `AmountInCents`, and a human-readable `Explanation`.

---

## 6. Roadmap

### Phase 1: Functional MVP (Completed in Initial Scaffold)
- [x] Monorepo setup (`backend/SplitWhy.sln` + `frontend/` Angular 22 PWA with `pwa-ui-core`).
- [x] `SplitWhy.Core` cent-precision split calculator & explainable debt simplifier + `xUnit` tests.
- [x] `SplitWhy.Api` Minimal APIs, EF Core (PostgreSQL / InMemory fallback), Scalar OpenAPI, and multi-stage `Dockerfile`.
- [x] Mobile-first Angular 22 UI with read-only offline cache, static landing playground, group workspace, WhatsApp summary export, and unit tests.

### Phase 2: Cloud Deployment & Polish
- [ ] Provision Neon/Supabase PostgreSQL and deploy `SplitWhy.Api` to Render/Koyeb.
- [ ] Deploy `frontend/` to Cloudflare Pages or Vercel and validate Open Graph cards via LinkedIn Post Inspector.

### Phase 3: Post-MVP Enhancements
- [ ] Real-time collaborative updates via SignalR.
- [ ] Percentage and share-ratio splits alongside equal and exact modes.
- [ ] Optional group PIN lock or user accounts.

# Frontend Agent Guide (`frontend/` — Angular 22 PWA)

This guide applies to all files under `frontend/`. Follow these rules alongside the root [AGENTS.md](../AGENTS.md).

---

## 1. Stack, Tooling & TypeScript Strictness

- **Framework:** Angular 22 (`@angular/build:application`, standalone components, `--ssr=false`).
- **Package Manager:** Always use **`pnpm`** (`pnpm --dir frontend ...`). Never use `npm` or `yarn`.
- **Reactivity:** Use Angular Signals (`signal`, `computed`, `effect`, `input`, `output`) and `ChangeDetectionStrategy.OnPush` on every component.
- **Strict TypeScript:** `tsconfig.json` enables `strict: true`, `strictTemplates: true`, `noPropertyAccessFromIndexSignature: true`, and `noImplicitReturns: true`.
  - **Zero `any`** anywhere (including unit tests and templates). Use explicit interfaces, generics, or `unknown` with narrowing.

---

## 2. Component & Folder Architecture

- **Separated Component Files:** Every component must split logic, template, and styles into separate `*.component.ts`, `*.component.html`, and `*.component.css` files (`templateUrl` / `styleUrl`). Never use inline `template` or `styles`.
- **Naming Conventions:** Use kebab-case filenames with explicit Angular suffixes (`*.component.ts`, `*.service.ts`, `*.model.ts`, `*.pipe.ts`, `*.spec.ts`) and matching PascalCase class names (`AppComponent`, `HomeComponent`, `GroupWorkspaceComponent`).
- **Directory Layout & Barrels (`index.ts`):**
  - `src/app/core/`: Singleton services, API DTO models, static landing demo snapshots (`data/`), currency formatting/parsing utilities (`utils/`), and `core/index.ts`.
  - `src/app/shared/`: Reusable stateless components (`AppHeaderComponent`, `DebtFlowRowComponent`, `ExplanationTimelineComponent`), `CentsCurrencyPipe`, and `shared/index.ts`.
  - `src/app/features/home/`: Landing playground, recent groups, and create-group modal (`index.ts` barrel).
  - `src/app/features/group/`: Workspace `/g/:slug` and its subcomponents (`index.ts` barrel).

---

## 3. Design System (`pwa-ui-core`) & Zero Tailwind CSS

- **Zero Tailwind CSS:** Never install Tailwind or use Tailwind utility classes. Use native CSS and `pwa-ui-core` tokens/classes (`@import "pwa-ui-core/styles";` in `src/styles.css`).
- **Local Package Link:** Linked in `frontend/package.json` as `"pwa-ui-core": "file:../../pwa-ui-core"` (two levels up from `frontend/`).
- **Theme Tokens & Pre-Hydration:** `src/styles.css` overrides `--pwa-brand-500` (`#10b981`) and `--pwa-brand-600` (`#059669`). `ThemeService` uses `localStorage` key **`'pwa_ui_theme'`**; `src/index.html` must read `'pwa_ui_theme'` in its inline pre-hydration script so initial paint matches `ThemeService`.
- **Exact `pwa-ui-core` Component Contracts:**
  - `PwaHeaderComponent` (`<pwa-header>`): `title` (required), `subtitle`, `badgeText`, `showNetworkStatus`, `showInstallButton`, `showUpdateBanner`; slots `[header-logo]`, `[header-actions]`.
  - `PwaModalComponent` (`<pwa-modal>`): `[isOpen]`, `title`, `subtitle`, `maxWidth`, `closeOnBackdrop`, `(close)`; slots `[modal-icon]`, default body, `[modal-footer]`.
  - `PwaKpiCardComponent` (`<pwa-kpi-card>`): `label` (required), `value` (required `string | number`), `unit`, `description` (no `title` or `trend` inputs).
  - `PwaBadgeComponent` (`<pwa-badge>`): `variant` (`'success' | 'warning' | 'danger' | 'info' | 'neutral'`), `label`, `showDot`, `pulseDot`.
  - `PwaToastContainerComponent` (`<pwa-toast-container>`): mounted once in `AppComponent`; triggered via `PwaToastService`.
- **Semantic CSS Classes:** `.pwa-btn` (`--primary`, `--secondary`, `--ghost`, `--danger`, `--soft`, `--sm`, `--lg`, `--chip`, `--icon`), `.pwa-card` (`--interactive`, `--subtle`), `.pwa-input-group`, `.pwa-label`, `.pwa-hint`, `.pwa-input`, `.pwa-select`, `.pwa-textarea`, `.pwa-container`, `.pwa-grid-kpis`, `.pwa-grid-2`, `.pwa-table-container`, `.pwa-table`, `.pwa-banner`.

---

## 4. Routing, PWA, Privacy & Read-Only Offline Cache

- **Base Href & Manifest:** Keep `<base href="/" />` in `src/index.html` and `"scope": "/"`, `"start_url": "/"` in `public/manifest.webmanifest` so `/g/:slug` deep links resolve bundles and icons from `/`.
- **Group Privacy (`/g/:slug`):**
  - Keep `X-Robots-Tag: noindex, nofollow` on `/g/*` in `public/_headers` (Cloudflare Pages) and `vercel.json` (Vercel).
  - Call `SeoService.setPrivateGroupMeta()` on `/g/:slug` and `SeoService.setPublicLandingMeta()` on `/`. Never inject private group data into static Open Graph tags.
- **API-Authoritative Storage & Read-Only Offline Cache:** `GroupRepositoryService` calls `/api/*` (proxied via `proxy.conf.json` to `http://localhost:5080` in dev). When offline or when the backend is unreachable, previously loaded groups remain viewable in read-only mode (`syncMode = 'cached'`) from `localStorage`, while all writes (create group, add/remove participant, add/delete expense) require an active API connection so `SplitWhy.Core` remains the single source of truth.

### Commands
```bash
pnpm --dir frontend start               # Dev server on http://localhost:4200
pnpm --dir frontend run build           # Production bundle + ngsw.json
pnpm --dir frontend test --watch=false  # Vitest unit tests
```

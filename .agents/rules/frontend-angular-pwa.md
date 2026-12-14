---
trigger: glob
globs: "**/frontend/**"
description: Angular 22 PWA, pwa-ui-core design system, strict TypeScript, Signals, and component separation rules for frontend files
---

# SplitWhy Frontend Rules (`frontend/`)

Apply these rules whenever creating, editing, or reviewing files under `frontend/` (full guide: `frontend/AGENTS.md`):

- **Package Manager:** Always use `pnpm` (`pnpm --dir frontend ...`), never `npm` or `yarn`.
- **Zero Tailwind CSS:** Use native CSS tokens and semantic classes from `pwa-ui-core` (`@import "pwa-ui-core/styles";` in `frontend/src/styles.css`, linked via `"pwa-ui-core": "file:../../pwa-ui-core"`).
- **Separated Component Files:** Every component must have separate `*.component.ts`, `*.component.html`, and `*.component.css` files (`templateUrl` / `styleUrl`). Never use inline `template` or `styles`.
- **Naming & Architecture:** Use kebab-case filenames (`*.component.ts`, `*.service.ts`, `*.model.ts`, `*.pipe.ts`, `*.spec.ts`), PascalCase class names, `ChangeDetectionStrategy.OnPush`, Signals (`signal`, `computed`, `effect`, `input`, `output`), and barrel exports (`index.ts`) across `core/`, `shared/`, and `features/`.
- **Strict TypeScript:** Zero `any` anywhere (including unit tests and templates).
- **Exact `pwa-ui-core` APIs:**
  - `PwaKpiCardComponent`: `label` (required), `value` (required), `unit`, `description` (no `title` or `trend`).
  - `ThemeService`: `localStorage` key `'pwa_ui_theme'` (must match `frontend/src/index.html` pre-hydration script).
- **Money & Routing:** Parse user decimal input via `parseDecimalToCents()` (never floats). Keep `<base href="/" />` in `index.html` and `"scope": "/"`, `"start_url": "/"` in `manifest.webmanifest` so `/g/:slug` deep links work.
- **Verify Before Finishing:** Run `pnpm --dir frontend run build` and `pnpm --dir frontend test --watch=false`.

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Vite dev server (http://localhost:5173)
npm run check        # typecheck + lint — run before considering a feature done
npm test             # Vitest unit/component tests (src/**/*.test.ts(x), jsdom)
npm run test:watch   # same, in watch mode
npm run test:e2e     # Playwright smoke test against a fresh production build
npm run typecheck    # tsc -b --noEmit
npm run lint         # eslint .
npm run build        # tsc -b && vite build (strict — use this)
npm run build:fast   # skips type checking, quick iteration only
npm run preview      # serve the production build
```

Verification is `npm run check`, `npm test`, `npm run build`, the scripts below, the smoke test, and manual browser testing at 320px width minimum.

- Vitest ([vitest.config.ts](vitest.config.ts)) reuses the Vite config, so the `@/` alias works. No globals: import `describe`/`it`/`expect` from `vitest`; [src/test/setup.ts](src/test/setup.ts) cleans up Testing Library and `localStorage`.
- [e2e/smoke.spec.ts](e2e/smoke.spec.ts) builds, serves `vite preview` under `/casino-idle-slots/` (port 4317, override with `E2E_PORT`) in demo mode and overwrites `dist/`. It fails on assets outside the base path or missing, page errors, a spin that is not credited, lost state after reload and horizontal overflow at 320px. On Windows it drives the installed Edge; CI uses Playwright's Chromium. Always import `test` from [e2e/fixtures.ts](e2e/fixtures.ts) (throwaway profile, cleanup by profile name).
- `npm run typecheck` also covers `scripts/*.ts`, `e2e/` and the config files via [tsconfig.tools.json](tsconfig.tools.json).

```bash
npm run verify:logic   # 109 assertions over the real game logic (idle loop, upgrades, prestige, XP, achievements, challenges, slot config)
npm run verify:assets  # every referenced asset path exists, no image above 400 KB
npm run verify:rtp     # solver that prints paste-ready paytables; the RTP assertions live in verify:logic
```

`verify:logic` runs on the pinned `tsx` devDependency and exits non-zero on failure. Extend `scripts/verify-logic.ts` when you add game logic.

`npm run check` passes without errors or warnings. `.github/workflows/ci.yml` runs check, test, build, verify:logic, verify:assets and test:e2e on every pull request; `deploy.yml` reuses it as its gate.

### MCP dev server

`packages/casino-mcp-server` is a workspace package exposing dev tools over stdio (`run_typecheck`, `run_lint`, `run_diagnostics`, `analyze_component`, `check_mobile_responsiveness`, `get_build_status`, `find_unused_exports`, `get_game_stats`, `list_assets`). Registered for VS Code in `.vscode/mcp.json`. It must be built before use:

```bash
npm run mcp:build
```

Ad-hoc invocation without an MCP client:

```bash
node scripts/query-mcp.mjs tools/call get_game_stats '{}'
```

## Architecture

### Provider chain and screen routing

`main.tsx` → `ErrorBoundary` → `App` → `AuthProvider` → `GameProvider` → `NavigationProvider` → `AppShell`.

There is **no react-router**. Navigation is a custom stack in [NavigationContext.tsx](src/contexts/NavigationContext.tsx): `currentScreen` is a `GameScreen` string union ([navigation.types.ts](src/types/navigation.types.ts)), `navigateTo(screen, params)` pushes onto a history array, `goBack()` pops (falling back to `CITY_MAP`). [ScreenRouter.tsx](src/components/layout/ScreenRouter.tsx) is a `switch` over `currentScreen`.

Adding a screen means touching three places: the `GameScreen` union, a `case` in `ScreenRouter`, and the component itself.

**Gotcha:** `ScreenRouter` defines *inline wrapper components* (`WorkersScreenWrapper`, `UpgradesScreenWrapper`, `PrestigeScreenWrapper`) that wrap panels/dialogs and map `GameContext` state into props. The standalone screens `features/prestige/PrestigeScreen.tsx`, `features/upgrades/UpgradesScreen.tsx`, and `features/workers/WorkersHQScreen.tsx` are **not routed** — check which one is actually rendered before editing. Both variants now delegate to the same context actions (`buyUpgrade`, `handlePrestige`), so there is no second implementation to keep in sync; keep it that way.

`MainLayout` gives `<main>` a `pt-16` because `TopBar` is `position: fixed` and out of the flow. Each screen brings its **own** scroll container (`h-full overflow-y-auto`) — don't put `overflow-hidden` back on `<main>`.

Files ending in `.new.tsx` / `.new.ts` (e.g. `CasinoCityMapScreen.new.tsx`, `map.constants.new.ts`) are uncommitted WIP alternatives imported by nothing. Don't assume they are live.

### State and persistence

All game state is a single flat `GameState` object ([game.types.ts](src/types/game.types.ts)), defaulted by `DEFAULT_GAME_STATE` in [game.constants.ts](src/constants/game.constants.ts). `GameProvider` exposes it plus derived economy values (`baseCPS`, `currentCPS`, `prestigeMultiplier`) and mutators (`hireWorker`, `upgradeWorker`, `handlePrestige`, `claimOfflineEarnings`, `saveGame`).

Persistence is the `useSupabaseGameState` hook in [persistence.ts](src/lib/persistence.ts): debounced save (1s) + auto-save interval (30s) + `saveImmediately()`. It **flattens/reshapes** `GameState` into the `game_states` table columns on save and rehydrates on load — adding a `GameState` field that must survive reloads requires editing *both* `saveToSupabase` and `loadFromSupabase` mapping blocks, not just the type. Several fields (notably lifetime vs. current-run earnings) have deliberate legacy-fallback logic there; preserve it.

**Demo mode:** when `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` are absent or `VITE_ENABLE_DEMO_MODE=true`, [supabase.ts](src/lib/supabase.ts) sets `isDemoMode` and exports `supabase` as `null`. Persistence then saves to **localStorage** under `casino-idle-slots:v1` (`{version, savedAt, state}`); `savedAt` is what offline earnings are measured against. Loading merges the save over `DEFAULT_GAME_STATE` via `mergeWithDefaults`, so adding a field only needs a default — no migration. Any new Supabase call must guard on `isDemoMode` / `hasBackendFeatures` — the client is null, not a stub. Never modify `supabase-schema.sql` without explicit permission.

Saving uses a 1 s debounce **with a 5 s max-wait**. The max-wait is load-bearing: idle income mutates state every second and would otherwise reset the debounce forever, leaving only the 30 s autosave. A `pagehide`/`visibilitychange` handler flushes on tab close.

### Idle economy

[useGameLoop.ts](src/hooks/game/useGameLoop.ts) drives passive income on a 1s `setInterval`. `calculateBaseCPS` = worker CPS from `WORKER_CONFIGS` × the Worker-Efficiency upgrade + the flat Idle-Income bonus; `calculateCurrentCPS` then applies the prestige multiplier.

Two invariants worth knowing:

- **The tick carries fractional coins** (`carryRef`). Without it, `Math.floor` per tick silently drops the remainder — a 1.5 CPS setup would earn 1/s, and anything under 1 CPS would earn nothing at all.
- **There is exactly one prestige multiplier**: `calculatePrestigeMultiplier(prestigePoints)` from [prestige.ts](src/lib/prestige.ts), used by both the UI and the income calculation. A second formula based on `prestigeLevel` used to exist here and made the displayed bonus fiction.

Offline earnings (`calculateOfflineEarnings`) take their cap and rate from the Night-Shift upgrade (base 4 h / 50 %); they are claimed once per session in `GameProvider` from the save's `savedAt` timestamp. Worker unlock gating (`canUnlockWorker`) chains workers off each other or off prestige points.

### Progression, upgrades, prestige

Pure logic lives outside React so it stays testable:

- [lib/upgrades.ts](src/lib/upgrades.ts) — costs, purchase, derived effects. **Ökonomie-Invariante: no upgrade may multiply slot coin payouts.** RTP sits just under 100 % (Golden Dragon: 98.72 %), so any win multiplier immediately turns the economy into a money printer. Upgrades affect idle income, XP, diamonds, offline yield and comfort only — see the header comment in [upgrades.constants.ts](src/constants/upgrades.constants.ts).
- [lib/progression.ts](src/lib/progression.ts) — XP curve, level-ups (which pay diamonds), achievement evaluation, daily challenges, login streak.
- [lib/prestige.ts](src/lib/prestige.ts) — `canPrestige` (requires `PRESTIGE_EARNINGS_REQUIREMENT` in the *current run*) and `applyPrestige`, the single reset implementation.

**Counter convention:** `totalX` is the current run and resets on prestige; `lifetimeX` runs forever and is written directly by the spin logic. `applyPrestige` must never add `totalX` into `lifetimeX` — that double-counted every run.

Achievements are evaluated centrally in a `GameProvider` effect. `evaluateAchievements` returns the *same object reference* when nothing unlocked, which is what stops that effect from looping.

### Slot machine engine

[useSlotMachine.ts](src/hooks/useSlotMachine.ts) owns spin flow and payout evaluation; per-machine balance lives entirely in `SLOT_MACHINE_CONFIGS` ([slot.constants.ts](src/constants/slot.constants.ts)) — symbols, weighted `symbolWeights`, `paytable`, jackpot/ultra chances, bet options, and an `animationProfile` that also times the async spin sequence. Jackpot/ultra rolls are evaluated *independently of the reel symbols* and override the paytable result. Balance changes belong in the config, never in the hook.

**Editing a paytable means recomputing the RTP.** The current values were solved by exact enumeration and each machine carries its verified RTP in a comment above `payoutProfile`. Rules the numbers depend on:

- Only a **full-reel match** pays (3-of-3, 4-of-4, 5-of-5). With just 4 symbols per machine, paying partial matches on 4/5 reels makes them near-certain — that is exactly how the old config reached 455 % and 1027 % RTP.
- `symbolWeights` must sum to 100, and jackpot chances are derived from a fixed share of the RTP budget (15 % jackpot, 5 % ultra) rather than hand-picked. Hand-tuned chances previously consumed 137 % of Golden Dragon's entire budget on their own.
- The "any pair" consolation gets ~12 % of the budget and absorbs rounding drift.

Auto-spin runs a fixed batch (`preferences.autoSpinBatchSize`) and switches itself off. Its effect depends **only** on the toggle — never add `coins` to those deps, or the 1 Hz idle tick restarts the loop forever and it never fires.

### Assets — the single most common source of production bugs

The app deploys to a **subdirectory** (`/CasinoIdleSlots/`), so `vite.config.ts` sets `base` conditionally on `NODE_ENV`. Every image path must go through `getAssetPath()` ([utils.ts](src/lib/utils.ts)) or, preferably, the `<AssetImage>` component ([asset-image.tsx](src/components/ui/asset-image.tsx)). A raw `<img src="/assets/...">` works in dev and 404s in production.

Asset paths are centralized as constants, not inlined: `asset.constants.ts` (slot symbols), `ui.constants.ts` (UI/category/challenge/upgrade icons), `economy.constants.ts` (currency + prestige ranks), `workers.constants.ts` (worker portraits), `map.constants.ts` (buildings), `avatar.constants.ts`. Add the path there first.

Many source PNGs have black backgrounds; the `.icon-blend` class (`mix-blend-mode: screen`, defined in [index.css](src/index.css)) makes them read as transparent. Apply it to game-art icons rendered on dark surfaces.

**`.icon-blend` has two failure modes worth knowing**, both hit on the city map:

- It blends against the nearest *stacking context*, not the page. A Framer Motion transform on any ancestor creates one, so the blend finds only transparency and the background stays visible. Move the blend to an ancestor that has neither `z-index` nor a transform.
- It only hides backgrounds *darker* than what they sit on. The building PNGs are dark violet (luminance 0.15–0.31), not black, so on the map they stayed visible as rectangles.

The map buildings therefore use genuinely cut-out assets in `public/assets/buildings/cutout/`, produced by [scripts/cutout-buildings.mjs](scripts/cutout-buildings.mjs) — an edge-limited flood fill from the image border (colour distance alone punches holes through dark walls; the Sobel edge stops it at the silhouette), downscaled to 512 px. The uncut originals stay in `buildings/` as the source. Re-run the script if the source art changes; per-asset threshold overrides live at the top of its algorithm block.

### City map

[CasinoCityMapScreen.tsx](src/features/map/CasinoCityMapScreen.tsx) composites individual building PNGs over a built stage: night sky, a distant skyline silhouette, a horizon glow, and an **isometric** ground grid at 26.57° that matches the 2:1 isometry of the building art. A perspective/vanishing-point grid works against those base plates — don't swap it back. `HORIZON_Y` sits high (13 %) because the ground plane carries almost the whole frame; move it down and the upper buildings float in the sky.

`BUILDING_LAYOUT` holds center-based `x/y/w/h/z` percentages against a 9:16 container, painter's-algorithm z-ordering, and aspect-ratio rules documented in-file (`h = w × 0.5625` for 1:1 art, `× 0.84375` for 2:3). Buildings are arranged in **four depth bands** that must not overlap within a band — the previous free-scattered values ran Worker HQ, Emerald and Dragon into each other. Building metadata (names, unlock requirements, target screen) lives in `MAP_BUILDINGS` in [map.constants.ts](src/constants/map.constants.ts).

Labels, lock pills and badges live in a **separate overlay layer above every building**, with names drawn in a second pass. Inside a building's own button they were painted over by higher-z neighbours; the second pass keeps a neighbour's lock pill off a name.

`public/assets/buildings/map_background.png` is a fully illustrated 1600×2848 isometric casino city — the painted original this map used to sit on, with all buildings already in the artwork. It is currently unused (the icon set is the interactive layer instead). If it is ever reinstated, the `position` values in `MAP_BUILDINGS` were measured against it and are roughly, but not exactly, aligned.

**Framer Motion gotcha, already fixed once:** never put CSS `transform: translate(-50%, -50%)` on a `motion.*` element that also animates `x/y/scale` — Motion overwrites the whole transform and the centering is lost. Keep positioning on an outer plain `<div>` and animation on the inner `motion` element.

## Conventions

- Path alias `@/` → `src/` (configured in both `tsconfig.json` and `vite.config.ts`).
- Balance values and asset paths go in `src/constants/**`; shared types in `src/types/**`. Update types + constants *before* writing logic.
- Features are self-contained under `src/features/<feature>/`; shared primitives in `src/components/ui/` (shadcn-style, Radix-based).
- Components PascalCase `.tsx`; hooks `useCamelCase`; constants SCREAMING_SNAKE_CASE; utility files kebab-case.
- **No emojis for game elements** — use assets via `AssetImage`. This was a deliberate cleanup pass; reintroducing emoji icons is a regression.
- Mobile-first: 44px minimum touch targets, layouts must hold at 320px width, avoid layout shift.
- Visual theme is "Midnight Luxury Lounge" — dark violet/blue, gold accents, cyan/pink highlights, glossy Vegas nightlife. No cartoon styling.
- `strictNullChecks` is on but full `strict` is not; `@typescript-eslint/no-explicit-any` is disabled.

## Deployment

Pushing to `main` does **not** deploy directly. `.github/workflows/update-portfolio.yml` fires a `repository_dispatch` at `MaxeLBerger/MaxeLBerger.github.io`, where this repo is a git submodule; the portfolio's workflow builds and publishes to `https://maximilianhaak.de/CasinoIdleSlots/`. Requires the `PORTFOLIO_UPDATE_TOKEN` secret. See [DEPLOYMENT.md](DEPLOYMENT.md) and [PORTFOLIO_INTEGRATION.md](PORTFOLIO_INTEGRATION.md).

## Reference docs in-repo

[ARCHITECTURE.md](ARCHITECTURE.md) (structure overview), [PRD.md](PRD.md) and [PRESTIGE_SYSTEM.md](PRESTIGE_SYSTEM.md) (game mechanics — consult before changing balance), [.github/copilot-instructions.md](.github/copilot-instructions.md) (design/behavior rules mirrored above), and [.github/instructions/memory.instructions.md](.github/instructions/memory.instructions.md) — a running session log including a **"User Reverts (DO NOT re-apply)"** section listing changes the user deliberately rolled back (AnimatedCounter/motion buttons in `TopBar.tsx`, AnimatePresence/PageTransition in `ScreenRouter.tsx`). Check it before re-proposing UI polish.

### Slot machine, map chronicle, start screen

- [lib/slot-engine.ts](src/lib/slot-engine.ts) is the only payout evaluation (pure, injectable random). Jackpots are rolled independently of the reels and then show `wild`/`ultra` symbols.
- The hook credits a win only after the last reel has landed (`REEL_LAND_MS` matches `.reel-land` in `index.css`).
- [lib/goals.ts](src/lib/goals.ts) is the ordered list of goals shown on the city map; new buildings with `requiredPrestige` join it automatically.
- `features/start/StartScreen.tsx` is shown on every load, before the intro or the map.
- Images are WebP (icons 256 px, buildings 512 px, backgrounds 1280 px). Full-size building sources live in `assets-source/`.
- UI text is German.


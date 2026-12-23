# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Vite dev server (http://localhost:5173)
npm run check        # typecheck + lint, run before considering a feature done
npm test             # Vitest unit/component tests (src/**/*.test.ts(x), jsdom)
npm run test:watch   # same, in watch mode
npm run test:e2e     # Playwright smoke test against a fresh production build
npm run typecheck    # tsc -b --noEmit
npm run lint         # eslint .
npm run knip         # unused files and dependencies (entries in knip.json)
npm run build        # tsc -b && vite build (strict, use this)
npm run build:fast   # skips type checking, quick iteration only
npm run preview      # serve the production build
```

Verification is `npm run check`, `npm run knip`, `npm test`, `npm run build`, the scripts below, the smoke test, and manual browser testing at 320px width minimum. Node 22.12 or newer (`.nvmrc`).

- Vitest ([vitest.config.ts](vitest.config.ts)) reuses the Vite config, so the `@/` alias works. No globals: import `describe`/`it`/`expect` from `vitest`; [src/test/setup.ts](src/test/setup.ts) cleans up Testing Library and `localStorage`.
- [e2e/smoke.spec.ts](e2e/smoke.spec.ts) builds, serves `vite preview` under `/casino-idle-slots/` (port 4317, override with `E2E_PORT`) in demo mode and overwrites `dist/`. It fails on assets outside the base path or missing, requests to foreign servers, page or console errors, a spin that is not credited, lost state after reload and horizontal overflow at 320px. On Windows it drives the installed Edge; CI uses Playwright's Chromium. Always import `test` from [e2e/fixtures.ts](e2e/fixtures.ts) (throwaway profile, cleanup by profile name).
- `npm run typecheck` also covers `scripts/*.ts`, `e2e/` and the config files via [tsconfig.tools.json](tsconfig.tools.json).

```bash
npm run verify:logic   # assertions over the real game logic (idle loop, upgrades, prestige, XP, achievements, challenges, slot config, RTP)
npm run verify:assets  # every referenced asset path exists, no image above 400 KB (favicons 60 KB)
npm run verify:rtp     # solver that prints paste-ready paytables; the RTP assertions live in verify:logic
```

`verify:logic` runs on the pinned `tsx` devDependency and exits non-zero on failure. Extend `scripts/verify-logic.ts` when you add game logic.

`npm run check` passes without errors or warnings. `.github/workflows/ci.yml` runs check, knip, test, build, a build-size comparison, verify:logic, verify:assets and test:e2e on every pull request; `deploy.yml` reuses it as its gate. The size comparison checks `dist/` against `docs/baseline/aktuell/` (ratchet, small tolerance); if the build grows on purpose, commit the new `build.json` with the reason. Measurement tools: [tools/audit/README.md](tools/audit/README.md).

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

`main.tsx` → `ErrorBoundary` → `App` → `AuthProvider` → `GameProvider` → `NavigationProvider` → `AppShell`. `main.tsx` also mounts the sonner `Toaster`.

There is **no react-router**. Navigation is a custom stack in [NavigationContext.tsx](src/contexts/NavigationContext.tsx): `currentScreen` is a `GameScreen` string union ([navigation.types.ts](src/types/navigation.types.ts)), `navigateTo(screen, params)` pushes onto a history array, `goBack()` pops (falling back to `CITY_MAP`). [ScreenRouter.tsx](src/components/layout/ScreenRouter.tsx) is a `switch` over `currentScreen`.

Adding a screen means touching three places: the `GameScreen` union, a `case` in `ScreenRouter`, and the component itself.

Side screens are loaded through `lazyScreen()` ([lazyScreen.tsx](src/components/layout/lazyScreen.tsx)), which shows a German reload message if a chunk is missing (stale deploy, offline). Never use bare `React.lazy`: the error would reach the root boundary and unmount the game. Animations use `m.*` under `LazyMotion strict` (`domAnimation`, no drag or layout animations); a `motion.*` element throws. The Supabase client is its own chunk, loaded by `initSupabase()` in `main.tsx` before the first render (backend mode only).

**Gotcha:** `ScreenRouter` defines *inline wrapper components* (`WorkersScreenWrapper`, `UpgradesScreenWrapper`) that wrap `WorkersPanel` and `UpgradesPanel` and map `GameContext` state into props. There are no separate screen components for these two; the wrappers delegate to the context actions (`buyUpgrade`, `handlePrestige`), so keep a single implementation. The VIP Lounge is its own screen, [PrestigeScreen](src/features/prestige/PrestigeScreen.tsx): it confirms by holding (`HoldToConfirm`, also by Enter/Space; a click without pointer or key opens a confirm dialog for screen readers) and calls `handlePrestige`. The statistics screen is `src/components/Statistics.tsx`. Some files under `src/components/` are reachable from no screen and are listed as extra entries in `knip.json` so knip accepts them: check that a component is actually imported before editing it.

`MainLayout` stacks `TopBar`, `<main>` and `BottomNav` in the flow (no fixed positioning). The top bar is one row everywhere; its height is the CSS variable `--hud-h` in [index.css](src/index.css), which the Toaster in `main.tsx` uses to start just below it. On `CITY_MAP` and `SLOT_MACHINE` it is see-through (`.hud-clear`): those two screens pull themselves up by `--hud-h` so their picture runs underneath. On `SLOT_MACHINE` a back arrow replaces the avatar and the bottom nav is hidden; its five destinations then sit in the "Mehr" menu ([navigation.constants.ts](src/constants/navigation.constants.ts)). Side screens use `ScenePage` ([ScenePage.tsx](src/components/game/ScenePage.tsx)): a painted room as header (`SCENES` in [scene.constants.ts](src/constants/scene.constants.ts)), back button, `h1`, one line of context; the settings screen has the plain `ScreenHeader`. Staff and upgrades share the coloured rows (`.band*` in `index.css`). Each screen brings its **own** scroll container (`h-full overflow-y-auto`): don't put `overflow-hidden` back on `<main>`.

`CasinoCityMapScreen.new.tsx` and `map.constants.new.ts` are committed WIP alternatives that no live code imports. Don't assume they are live.

### State and persistence

All game state is a single flat `GameState` object ([game.types.ts](src/types/game.types.ts)), defaulted by `DEFAULT_GAME_STATE` in [game.constants.ts](src/constants/game.constants.ts). `GameProvider` ([GameContext.tsx](src/contexts/GameContext.tsx)) exposes it plus derived economy values (`baseCPS`, `currentCPS`, `prestigeMultiplier`), the offline-earnings notice and the actions (`hireWorker`, `upgradeWorker`, `buyUpgrade`, `handlePrestige`, `claimDailyReward`, `resetGame`, `saveGame`).

Actions are pure functions `(state) => state` that return the *same reference* when not possible. `commit` checks them against the current state (ref) and applies them as a functional updater, so the boolean result, sounds and toasts are reliable. Don't set a `success` flag inside a state updater.

Persistence is the `useSupabaseGameState` hook in [persistence.ts](src/lib/persistence.ts): debounced save (1s) with a 5 s max-wait, auto-save (30s, only when something changed) and `saveImmediately()`. The max-wait is load-bearing: idle income mutates state every second and would otherwise reset the debounce forever. A `pagehide`/`visibilitychange` handler flushes on tab close.

**Demo mode:** when `VITE_SUPABASE_URL` (a valid `https:` URL) or `VITE_SUPABASE_ANON_KEY` is missing, or `VITE_ENABLE_DEMO_MODE=true`, [supabase.ts](src/lib/supabase.ts) sets `isDemoMode` and exports `supabase` as `null`. The game then saves to **localStorage** under `casino-idle-slots:v1` (`{version, savedAt, state}`); `savedAt` is what offline earnings are measured against. Any new Supabase call must guard on `isDemoMode` / `hasBackendFeatures`: the client is null, not a stub. Never modify `supabase-schema.sql` without explicit permission.

**Adding a field:** loading merges over `DEFAULT_GAME_STATE` via `mergeWithDefaults` (which also sanitizes numbers), so demo mode only needs a default. With a backend the hook flattens `GameState` into the `game_states` columns: a field that must survive reloads there needs *both* `toGameStateRow` and `fromGameStateRow` in [storage/supabase-row.ts](src/lib/storage/supabase-row.ts). Several fields (notably lifetime vs. current-run earnings) have deliberate legacy-fallback logic; preserve it.

**Storage safety, do not weaken:** a save that could not be read is never overwritten or deleted automatically. A failed load blocks every write path for the session. An unreadable demo-mode save is copied into one of the `casino-idle-slots:v1:corrupt` slots, the last good one stays in `casino-idle-slots:v1:backup`, and saving resumes only when the player explicitly starts over (`startOver`, offered only if the copy is verified). Save failures (e.g. quota) are reported to the player. Covered by `src/lib/persistence*.test.ts(x)` with fixtures in [src/test/fixtures/saves.ts](src/test/fixtures/saves.ts).

**Save format and versions:** [storage/save-format.ts](src/lib/storage/save-format.ts) holds the envelope as pure functions (`parseSave`, `serializeSave`, `mergeWithDefaults`, migration chain `MIGRATIONS`). `CURRENT_SAVE_VERSION` is still 1 and the shape is unchanged, so older app versions (rollback) read every save. A save with a *higher* version is reported as `loadError: 'newer'` and left untouched. Changing the shape means: bump the version, add a migration, and decide what an older build does with the new shape (it ignores `version` and merges `state` over its defaults).

**Export/import:** [storage/save-transfer.ts](src/lib/storage/save-transfer.ts) (file and `CIS1:` text code, settings screen). An import is validated, confirmed, then `importState` copies the current raw save (verified) to `casino-idle-slots:v1:before-import` if that slot is empty (the original is never overwritten), otherwise to `:before-import:last`, blocks all further writes and the page reloads. A save under a load error is only replaced if its raw copy sits in a corrupt slot (`load-blocked` otherwise). Only in demo mode.

**Tabs:** [storage/tab-lock.ts](src/lib/storage/tab-lock.ts). Only the tab holding the Web Lock `casino-idle-slots:leader` saves; others show `TabConflictDialog` and never write. Closing or crashing the leader frees the lock; "Hier weiterspielen" asks the leader (BroadcastChannel) to flush and let go, then reloads and steals the lock if the leader did not answer. Before letting go the leader waits (max 8 s) for running spins (`storage/pending-actions.ts`, ended in the credit updater of `useSlotMachine`) so the win is saved, not just the bet. Without Web Locks, or if a lock request fails with anything but `AbortError`, every tab saves, as before. A tab with an old app version ignores the lock; the leader only warns (`foreignWrite`, via `storage` events), it cannot stop it.

### Idle economy

[useGameLoop.ts](src/hooks/game/useGameLoop.ts) drives passive income on a 1s `setInterval`. `calculateBaseCPS` = worker CPS from `WORKER_CONFIGS` × the Worker-Efficiency upgrade + the flat Idle-Income bonus; `calculateCurrentCPS` then applies the prestige multiplier.

Two invariants worth knowing:

- **The tick carries fractional coins** (`carryRef`). Without it, `Math.floor` per tick silently drops the remainder: a 1.5 CPS setup would earn 1/s, and anything under 1 CPS would earn nothing at all.
- **There is exactly one prestige multiplier**: `calculatePrestigeMultiplier(prestigePoints)` from [prestige.ts](src/lib/prestige.ts), used by both the UI and the income calculation. A second formula based on `prestigeLevel` used to exist here and made the displayed bonus fiction.

Offline earnings (`calculateOfflineEarnings`) take their cap and rate from the Night-Shift upgrade (base 4 h / 50 %); they are credited once per session in `GameProvider` from the save's `savedAt` timestamp, and the dialog only appears after at least 5 minutes away. Worker unlock gating (`canUnlockWorker`) chains workers off each other or off prestige points.

### Progression, upgrades, prestige

Pure logic lives outside React so it stays testable:

- [lib/upgrades.ts](src/lib/upgrades.ts): costs, purchase, derived effects. **Ökonomie-Invariante: no upgrade may multiply slot coin payouts.** RTP sits just under 100 % (Golden Dragon: 98.72 %), so any win multiplier immediately turns the economy into a money printer. Upgrades affect idle income, XP, diamonds, offline yield and comfort only, see the header comment in [upgrades.constants.ts](src/constants/upgrades.constants.ts).
- [lib/progression.ts](src/lib/progression.ts): XP curve, level-ups (which pay diamonds), achievement evaluation, daily challenges, login streak.
- [lib/prestige.ts](src/lib/prestige.ts): `canPrestige` (requires `PRESTIGE_EARNINGS_REQUIREMENT` in the *current run*) and `applyPrestige`, the single reset implementation.

**Counter convention:** `totalX` is the current run and resets on prestige; `lifetimeX` runs forever and is written directly by the spin logic. `applyPrestige` must never add `totalX` into `lifetimeX`: that double-counted every run.

Daily challenges roll over on the *local* date, also while the tab stays open.

Achievements are evaluated centrally in a `GameProvider` effect (only after the session start has booked offline earnings). `evaluateAchievements` returns the *same object reference* when nothing unlocked, which is what stops that effect from looping.

### Slot machine engine

[useSlotMachine.ts](src/hooks/useSlotMachine.ts) owns the spin flow; [lib/slot-engine.ts](src/lib/slot-engine.ts) is the only payout evaluation (pure, injectable random). The hook credits a win only after the last reel has landed (`REEL_LAND_MS` matches `.reel-land` in `index.css`). The cabinet's colours per casino hang on `data-tier` (`.slot-room` in `index.css`); only the middle row counts, big wins open the full-screen `SpinResultOverlay`, small ones stay in the line below the reels. Per-machine balance lives entirely in `SLOT_MACHINE_CONFIGS` ([slot.constants.ts](src/constants/slot.constants.ts)), symbols, weighted `symbolWeights`, `paytable`, jackpot/ultra chances, bet options, and an `animationProfile` that also times the async spin sequence. Jackpot/ultra rolls are evaluated *independently of the reel symbols*, override the paytable result and then show `ultra`/`wild` symbols on all reels. Balance changes belong in the config, never in the hook.

**Editing a paytable means recomputing the RTP.** The current values were solved by exact enumeration and each machine carries its verified RTP in a comment above `payoutProfile`. Rules the numbers depend on:

- Only a **full-reel match** pays (3-of-3, 4-of-4, 5-of-5). With just 4 symbols per machine, paying partial matches on 4/5 reels makes them near-certain: that is exactly how the old config reached 455 % and 1027 % RTP.
- `symbolWeights` must sum to 100, and jackpot chances are derived from a fixed share of the RTP budget (15 % jackpot, 5 % ultra) rather than hand-picked. Hand-tuned chances previously consumed 137 % of Golden Dragon's entire budget on their own.
- The "any pair" consolation gets ~12 % of the budget and absorbs rounding drift.

Auto-spin runs a fixed batch (`preferences.autoSpinBatchSize`) and switches itself off. The toggle is local hook state and deliberately not saved. Its effect depends **only** on the toggle (and the stable `spin`): never add `coins` to those deps, or the 1 Hz idle tick restarts the loop forever and it never fires.

### Assets: the single most common source of production bugs

The app deploys to a **subdirectory** (`/casino-idle-slots/`), so `vite.config.ts` sets `base` conditionally on `NODE_ENV`. Every image path must go through `getAssetPath()` ([utils.ts](src/lib/utils.ts)) or, preferably, the `<AssetImage>` component ([asset-image.tsx](src/components/ui/asset-image.tsx)). A raw `<img src="/assets/...">` works in dev and 404s in production.

Asset paths are centralized as constants, not inlined: `asset.constants.ts` (slot symbols), `ui.constants.ts` (UI/category/challenge/upgrade icons), `economy.constants.ts` (currency), `game.constants.ts` (prestige ranks), `workers.constants.ts` (worker portraits), `map.constants.ts` (buildings), `avatar.constants.ts`. Add the path there first.

Images are WebP (icons 256 px, buildings 512 px, backgrounds 1280 px); full-size building sources live in [assets-source/](assets-source/README.md). Icons (`ranks/`, `ui_items/`, three `actions/` icons, the jackpot/scatter/bonus art in `slots/`) are real alpha WebP, cut out by [scripts/cutout-icons.py](scripts/cutout-icons.py) (Pillow, numpy, scipy; flood fill from the border over near-black pixels, 1 px erosion, soft edge). The originals with black backgrounds are in `assets-source/icons/`; re-run the script after replacing one. `verify:assets` fails if one of these icons loses its alpha channel. Do not use `mix-blend-mode` to hide a background: it blends against the nearest stacking context (a Framer Motion transform on an ancestor breaks it) and only hides backgrounds darker than the surface, so it fails on light surfaces. The `.icon-blend` class no longer exists.

Reel symbols (`slots/<machine>/`) and staff portraits (`staff/`) are cut out too, because they stand on ivory reels and coloured rows. [scripts/build-cutouts.py](scripts/build-cutouts.py) builds them from the masters in `assets-source/icons/slots/` and `assets-source/icons/staff/` (masks made with rembg; a flood fill damages dark areas that only show on light ground), and the player avatars (`avatars/`) from `assets-source/icons/avatars/`. The rooms in `public/assets/scenes/` are cropped from `assets-source/scenes/` by [scripts/build-scenes.py](scripts/build-scenes.py). `verify:assets` checks their alpha channel.

`public/assets/buildings/cutout/` holds the individual buildings of the former map. Live code only uses the VIP Lounge from it (`PrestigeScreen`).

### City map

[CasinoCityMapScreen.tsx](src/features/map/CasinoCityMapScreen.tsx) shows one painting of the whole city (`public/assets/buildings/city.webp`, 1200 x 2136) in which every building can be tapped. [scripts/compose-city.py](scripts/compose-city.py) builds it (and the blurred `city_blur.webp` for the sides of wide screens) from `assets-source/city/`: the Emerald tower is a separate image placed into the painting.

All positions live in [city.constants.ts](src/constants/city.constants.ts) in percent of the painting: `CITY_SPOTS` (tap area, sign, crop for the info card; key order is stacking order, back to front), `CITY_SHADES` (dimming of locked casinos) and `CITY_LIGHTS` (breathing lights). Names, unlock requirements and targets stay in `MAP_BUILDINGS` ([map.constants.ts](src/constants/map.constants.ts)). A new building needs a place in the painting, not just a constant.

- [CityStage.tsx](src/features/map/CityStage.tsx) draws the painting and its life (lights, windows, fountain, fog), memoized so it does not re-render on the 1 Hz income tick. All motion is CSS and stops under reduced motion.
- Tapping a building opens [BuildingSheet.tsx](src/features/map/BuildingSheet.tsx) (crop, description or lock reason with progress, one button); only that button enters. It takes the place of the goal bar [MapHud.tsx](src/features/map/MapHud.tsx), which is fed by [lib/goals.ts](src/lib/goals.ts): an ordered list of goals; casino buildings with `requiredPrestige` join it automatically. In e2e tests use `enterBuilding()` from the fixtures.
- Signs and badges (`.map-mark`) must not overlap at 320, 390 and 1440 px (checked in `e2e/layout.spec.ts` and `tools/audit/shots.mjs`); lock and badge rules are in [lib/map-status.ts](src/lib/map-status.ts).
- On low screens the painting is taller than the space and scrolls, starting at the bottom.

`features/start/StartScreen.tsx` is shown on every load, before the intro or the map; it and `StoryIntro` use the same painting. `map_background.webp` is only referenced by files no screen reaches.

**Framer Motion gotcha, already fixed once:** never put CSS `transform: translate(-50%, -50%)` on a `motion.*` element that also animates `x/y/scale`: Motion overwrites the whole transform and the centering is lost. Keep positioning on an outer plain `<div>` and animation on the inner `motion` element.

## CSS and fonts

[src/main.css](src/main.css) is the **only** CSS entry: Tailwind and `tw-animate-css` are imported there once, followed by `styles/fonts.css`, `styles/theme.css` and `index.css`. Don't add a second `@import 'tailwindcss'`. `@source not` keeps class names in `docs/` and `tools/` out of the build.

Fonts are self-hosted from the `@fontsource/*` packages via [src/styles/fonts.css](src/styles/fonts.css), Latin subsets only: Barlow for text, Barlow Condensed (`font-display`, all headings) for headings, numbers and buttons. Don't load fonts or other assets from foreign servers; the smoke test fails on such requests.

## Conventions

- Path alias `@/` → `src/` (configured in both `tsconfig.json` and `vite.config.ts`).
- Balance values and asset paths go in `src/constants/**`; shared types in `src/types/**`. Update types + constants *before* writing logic.
- Features are self-contained under `src/features/<feature>/`; shared primitives in `src/components/ui/` (shadcn-style, Radix-based).
- Components PascalCase `.tsx`; hooks `useCamelCase`; constants SCREAMING_SNAKE_CASE; utility files kebab-case.
- **No emojis for game elements**: use assets via `AssetImage`. This was a deliberate cleanup pass; reintroducing emoji icons is a regression.
- Mobile-first: 44px minimum touch targets, layouts must hold at 320px width, avoid layout shift.
- Visual theme is "Lebende Stadt": warm violet night, neon and gold. Colours carry meaning: **gold** is money or the main action, **turquoise** (`accent`) is progress or selection. Gold buttons have a hard edge (`shadow-press`) and sink when pressed. Tokens are in [theme.css](src/styles/theme.css).
- Success messages go through `notifyGame` ([lib/notify.ts](src/lib/notify.ts)), not `toast.success`: the Toaster shows one toast at a time, so game events are bundled and held back on the title screen and while a save problem is on screen.
- UI text is German.
- `strict` and `noUncheckedIndexedAccess` are on, lint is type-aware; `@typescript-eslint/no-explicit-any` is disabled.

## Deployment

**Every push to `main` publishes the game**, documentation-only merges included. [deploy.yml](.github/workflows/deploy.yml) runs the CI checks, builds with `NODE_ENV=production` and publishes `dist/` to GitHub Pages at `https://maximilianhaak.de/casino-idle-slots/`. See [DEPLOYMENT.md](DEPLOYMENT.md).

## User Reverts (DO NOT re-apply)

The user deliberately rolled these back. Do not propose or re-add them:

- **`TopBar.tsx`:** AnimatedCounter and motion-button enhancements.
- **`ScreenRouter.tsx`:** AnimatePresence and PageTransition wrapper (screen transitions).

## Reference docs

[DEPLOYMENT.md](DEPLOYMENT.md), [tools/audit/README.md](tools/audit/README.md), [.github/copilot-instructions.md](.github/copilot-instructions.md) (short form of the hard rules above) and [docs/playbook-upgrade.md](docs/playbook-upgrade.md) (upgrade plan). `docs/archiv/` holds outdated documents for history only: they are **not authoritative** and partly contradict the code. For game mechanics and balance the code and `scripts/verify-logic.ts` are the reference.

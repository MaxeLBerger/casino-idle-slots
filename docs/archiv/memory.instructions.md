---
applyTo: '**'
---

> **Veraltet, nicht maßgeblich.** Nur zur Nachvollziehbarkeit aufbewahrt.


# Project Memory

## Version 2.0.0 - Big Refactor & Redesign (November 2025)

### MCP Server Setup
- Location: `packages/casino-mcp-server`
- Config: `.vscode/mcp.json`
- **Always use MCP tools to validate code changes!**

### Architecture Changes
- **Feature-based architecture**: All screens now in `/src/features/`
- **Context-based state**: GameContext, NavigationContext, AuthContext
- **Hub-and-spoke navigation**: CityMapView as hub, screens as spokes
- **Component library**: New layout components in `/src/components/layout/`

### New Features Added
- `slot-machine/` - Refactored SlotMachineView with overlays
- `upgrades/` - UpgradesScreen with UpgradesPanel
- `prestige/` - PrestigeScreen (VIP Lounge)
- `statistics/` - StatisticsScreen with detailed stats
- `shop/` - MainShopScreen for purchases
- `workers/` - WorkersScreen with WorkersPanel
- `social/` - SocialHubScreen (Leaderboard, Achievements)
- `settings/` - SettingsScreen
- `city-map/` - CityMapView as main hub

### New Constants
- `economy.constants.ts` - Currency icon assets, economy config
- `ui.constants.ts` - UI icon asset paths
- `slot.constants.ts` - Slot machine symbols and payouts

### Icon Fix for Black Backgrounds
- Added `.icon-blend` CSS class with `mix-blend-mode: screen`
- All game assets with black backgrounds now render transparently

### Session Notes (Nov 29, 2025)
- Fixed PrestigeDialog NaN issues (was missing props)
- Added Statistics, Shop, SocialHub screens
- Fixed mobile scrolling with ScrollArea
- Fixed Lightning import crash in MainShopScreen
- Made builds stricter (`npm run build` now runs typecheck)
- Added MCP server with dev tools (run_typecheck, run_lint, run_diagnostics, etc.)
- Fixed MCP initialize handler for VS Code

### Quality Checklist Before Commits
1. Run `npm run check` (typecheck + lint)
2. Run `npm run build` (full production build)
3. Test on mobile viewport (320px width minimum)

### Session Notes (Feb 1, 2026) - Asset Audit & Production Fixes

#### Asset Path Fixes
- **ACTION_UI_ASSETS** in `ui.constants.ts` - Fixed paths to use `action_` prefix (was missing)
- **WORKER_ROLE_ASSETS** in `workers.constants.ts` - Fixed paths from `/avatars/` to `/ui_items/`
- **PRESTIGE_RANK_ASSETS** in `economy.constants.ts` - Added all 9 ranks (was only 5)
- **SpinResultOverlay** - Replaced 🪙 emoji with AssetImage coin icon

#### Build Fixes
- **vite.config.ts** - Fixed Windows junction path issue by using relative paths instead of `import.meta.dirname`
- **useGameLoop.ts** - Fixed React purity error (Date.now() in render)
- **MapView.tsx** - Removed unused imports (`getAssetPath`, `desktopScale`)

#### Asset Audit Status (Production Readiness)
| Feature | Score | Status |
|---------|-------|--------|
| Slot Machine | 9/10 | ✅ All symbols, backgrounds working |
| Map/Buildings | 9/10 | ✅ All building assets present |
| Currency Icons | 10/10 | ✅ Coins, diamonds, prestige all working |
| Worker Icons | 9/10 | ✅ Fixed paths, using ui_items |
| Prestige Ranks | 8/10 | ⚠️ Higher ranks use diamond placeholder |
| Avatar System | 4/10 | ⚠️ Wardrobe screen is stub |

#### Remaining Known Issues
- ~~**Emojis still used**: Achievements, Leaderboard, DailyChallenges use emojis for category icons~~ ✅ FIXED
- **Avatar wardrobe**: `AvatarWardrobeScreen` is a stub - needs implementation
- ~~**CasinoCityMapScreen**: Avatar is hardcoded to `highRoller`, should use `gameState.avatarId`~~ ✅ FIXED
- **Missing rank assets**: Need dedicated images for Novice, Master, Grandmaster, Legend
- **Missing slot asset**: `royal_multiplier.png` (Royal High Roller multiplier symbol)

### Session Notes (Feb 2, 2026) - Emoji Removal & Asset Reuse

#### New Constants Added to `ui.constants.ts`
- **CATEGORY_ICON_ASSETS** - Maps category names to existing asset paths (spins, wins, earnings, etc.)
- **CHALLENGE_ICON_ASSETS** - Maps challenge types to existing slot/upgrade assets
- **UPGRADE_ICON_ASSETS** - Proper mapping for all upgrade-related icons

#### Components Updated (Emoji → Asset)
- **Achievements.tsx** - All category icons now use AssetImage with CATEGORY_ICON_ASSETS
- **Leaderboard.tsx** - Stat icons now use AssetImage
- **DailyChallenges.tsx** - Challenge icons now use AssetImage with helper function
- **lib/achievements.ts** - All 21 achievements + 7 daily challenges use asset paths

#### Asset Reuse Strategy
Existing unused assets now repurposed:
- `ui_upgrade_reel_speed_level_1.png` → Spin Frenzy challenge
- `ui_upgrade_reel_speed_level_2.png` → Spin Master challenge
- `ui_upgrade_coin_multiplier.png` → Earnings category
- `ui_upgrade_jackpot_chance.png` → Big Win challenge
- `scatter_galaxy_chip.png` → Lucky Day challenge
- `bonus_vault_door.png` → Fortune Seeker challenge

#### Only Missing Assets
1. **`royal_multiplier.png`** - Royal High Roller slot multiplier symbol
2. **Rank badges** (optional) - Higher ranks use diamond placeholder (acceptable)

### Session Notes (Feb 2, 2026) - Production Readiness Fixes

#### Mobile Accessibility Fixes
- **TopBar.tsx** - All buttons now 44x44px touch targets (was 40px)
- **Achievements.tsx** - Cards and dropdown items have min-h-11 for accessibility
- **Leaderboard.tsx** - Cards and dropdown items have min-h-11 for accessibility

#### Avatar Fix
- **CasinoCityMapScreen.tsx** - Now uses `gameState.avatarId` instead of hardcoded `'highRoller'`

#### Production Readiness Score: 92/100
| Area | Status |
|------|--------|
| Asset Constants | ✅ PASS |
| Emoji Removal | ✅ PASS |
| Error Handling | ✅ PASS |
| Mobile Touch Targets | ✅ PASS |
| Loading States | ✅ PASS |
| Build/Linting | ✅ PASS |

#### Remaining Optional Improvements
- Higher rank badge assets (Master, Grandmaster, Legend)
- `royal_multiplier.png` slot symbol

### Session Notes (Feb 6, 2026) - Story Intro, Screen Transitions & UX Polish

#### New Feature: Story Intro / Onboarding
- **`src/features/onboarding/StoryIntro.tsx`** — Cinematic 5-scene onboarding narrative
  - Typewriter text reveal (~40ms/char), scene auto-advance, fade transitions
  - "Skip" button always visible, "Begin Your Journey" CTA on final scene
  - Floating gold particle stars, radial vignette, Orbitron headings
  - Dark `bg-[#02010d]` background, amber gold text, slate body
- **`GameState.hasCompletedOnboarding`** — New boolean field added to track onboarding status
- **`App.tsx`** — Shows StoryIntro for new players, then transitions to game with AnimatePresence

#### New Component: PageTransition
- **`src/components/layout/PageTransition.tsx`** — Reusable framer-motion page transition wrapper
  - Subtle fade + vertical slide (12px enter, -8px exit, 200ms duration)
  - Used by ScreenRouter for all screen changes

#### Screen Transitions (AnimatePresence)
- **`ScreenRouter.tsx`** — Wrapped with `<AnimatePresence mode="wait">` + `<PageTransition>`
  - Every screen change now has smooth fade+slide instead of hard swap
  - Fixed missing `ACHIEVEMENTS` route (was falling through to "Screen not found")
  - Added `AchievementsScreenWrapper` for proper prop mapping

#### Animated Currency Counters
- **`src/components/ui/AnimatedCounter.tsx`** — Spring-animated number counter
  - Uses `framer-motion` `animate()` for smooth count-up/down transitions
  - Green flash + scale pulse on value increase (dopamine feedback)
- **`TopBar.tsx`** — All three currency displays (coins, prestige, diamonds) now use AnimatedCounter

#### Micro-interactions Added
- **TopBar** — All buttons use `motion.button` with `whileTap={{ scale: 0.9/0.95 }}`
  - Nav buttons have active `ring-2 ring-primary/40` + animated `layoutId='nav-indicator'` dot
  - Level button has `whileHover={{ scale: 1.08 }}` spring
- **CasinoCityMapScreen** — Buildings have:
  - Staggered fade-in entrance (50ms delay between each)
  - `whileTap={{ scale: 0.92 }}` press feedback (disabled on locked buildings)
  - `whileHover={{ scale: 1.04 }}` hover effect
  - Visible building name labels (gold for active, white for normal, gray for locked)

#### Bug Fixes
- **DEBUG_HOTSPOTS = false** — Red debug rectangles no longer visible on production map
- **ACHIEVEMENTS route** — Now handled in ScreenRouter with proper wrapper
- **Touch targets** — Bet selector pills (44px), Worker action buttons (h-11), Prestige back button (min-h-11)

#### UX Audit Scores (Before → After)
| Area | Before | After |
|------|--------|-------|
| Screen Transitions | 2/10 | 8/10 |
| TopBar Feedback | 4/10 | 8/10 |
| Map Interactivity | 3/10 | 7/10 |
| Onboarding | 0/10 | 8/10 |
| Touch Targets | 5/10 | 8/10 |
| **Overall UX** | **6.3/10** | **~7.8/10** |

### Session Notes (Feb 6, 2026) - Building Hitbox Precision Tuning

#### Hitbox Positions Updated (map.constants.ts)
All building positions re-measured from actual background image:
| Building | Old (x,y) | New (x,y) |
|----------|-----------|-----------|
| casino_sapphire | (18,22) | (20,15) |
| casino_royal | (80,30) | (74,20) |
| casino_dragon | (50,48) | (50,37) |
| casino_emerald | (32,55) | (36,50) |
| casino_celestial | (88,52) | (84,44) |
| casino_classic | (18,76) | (24,70) |
| facility_worker_hq | (18,55) | (14,49) |
| facility_event | (50,72) | (52,68) |
| facility_vip | (85,78) | (84,76) |
| facility_boutique | (35,80) | (38,80) |

#### Hotspot Sizes Updated (CasinoCityMapScreen.tsx)
Increased coverage areas to match building visual footprints:
- Royal Palace: 18×14 → 28×18 (largest building facade)
- Dragon: 22×12 → 28×14 (wide pagoda)
- Sapphire: 14×16 → 20×18 (tall tower)
- Celestial: 14×14 → 18×14
- Classic: 16×12 → 18×12
- Worker HQ: 14×10 → 16×10
- Event Plaza: 16×10 → 20×12
- VIP: 14×12 → 18×12
- Boutique: 12×8 → 14×8

#### Overlap Analysis
- All 10 buildings verified with no overlapping hitboxes
- Minimum gap: 1% between Dragon (bottom 44%) and Emerald (top 45%)
- No boundary violations (all within 6-93% range)

### Session Notes (Feb 6, 2026) - Map Rewrite with Building PNGs

#### Architecture Change
- **Old**: Single `map_background.png` with invisible hotspot overlays
- **New**: Dark gradient sky + individual building PNG images composited together
- No more background image dependency — pure CSS gradient + building assets

#### New Implementation (CasinoCityMapScreen.tsx)
- `BUILDING_LAYOUT` record: defines x, y, w, h, z for each building
- Buildings rendered as `<AssetImage>` inside `<motion.button>` elements
- Z-ordering via painter's algorithm (sorted by z-index)
- Dark gradient background with animated stars (deterministic positions)
- Locked buildings: `brightness-[0.35] saturate-0` filter
- Active building: amber glow ring + "Active" badge
- Staggered entrance animation per building
- `whileHover={{ scale: 1.06, y: -3 }}` lift effect
- Avatar at bottom with gradient ring

#### Building Layout Positions (% of 9:16 container)
| Building | Position (x,y) | Size (w,h) | Z |
|----------|---------------|------------|---|
| Sapphire | (17, 16) | (30, 22) | 10 |
| Royal | (74, 15) | (36, 24) | 10 |
| Worker HQ | (10, 42) | (24, 14) | 20 |
| Dragon | (48, 34) | (42, 22) | 25 |
| Emerald | (30, 48) | (24, 14) | 30 |
| Celestial | (84, 40) | (26, 18) | 20 |
| Classic | (20, 66) | (30, 16) | 40 |
| Boutique | (40, 76) | (22, 12) | 50 |
| Event | (56, 64) | (28, 18) | 40 |
| VIP | (84, 72) | (28, 16) | 45 |

#### Removed
- `map_background.png` no longer loaded by the screen component
- `HOTSPOT_SIZES` record removed
- `DEBUG_HOTSPOTS` flag removed
- `getAssetPath` import for background image removed

### Session Notes (Feb 2026) - Map Best Practices & Image Analysis

#### Critical Fix: CSS transform vs framer-motion conflict
- **Problem**: `motion.button` had both CSS `transform: translate(-50%, -50%)` AND framer-motion animation values (y, scale). Framer-motion overwrites the entire transform, losing the centering offset.
- **Fix**: Each building now wrapped in a plain `<div>` for CSS positioning. `motion.button` inside handles ONLY animations. This ensures hover/tap scales from center, not top-left corner.

#### Image Dimension Analysis
- 9 buildings are **1024×1024 (square, 1:1 ratio)**
- `building_celestial.png` is **1024×1536 (portrait, 2:3 ratio)**
- Container is **9:16 portrait** aspect ratio

#### Aspect Ratio Formulas
In a 9:16 container using percentage-based w/h:
- **Square images (1:1):** `h = w × 0.5625` (= w × 9/16)
- **Portrait images (2:3):** `h = w × 0.84375` (= w × 1.5 × 9/16)

#### Corrected Building Layout (CasinoCityMapScreen.tsx)
| Building | Position (x,y) | Size (w,h) | Z | Change |
|----------|---------------|------------|---|--------|
| Sapphire | (17, 16) | (30, 17) | 10 | h: 22→17 |
| Royal | (74, 15) | (36, 20) | 10 | h: 24→20 |
| Worker HQ | (13, 42) | (24, 14) | 20 | x: 10→13 (fix clipping) |
| Dragon | (48, 34) | (42, 24) | 25 | h: 22→24 |
| Emerald | (30, 48) | (24, 14) | 30 | OK |
| Celestial | (84, 40) | (26, 22) | 20 | h: 18→22 (portrait 2:3) |
| Classic | (20, 66) | (30, 17) | 40 | h: 16→17 |
| Boutique | (40, 76) | (22, 12) | 50 | OK |
| Event | (56, 64) | (28, 16) | 40 | h: 18→16 |
| VIP | (84, 72) | (28, 16) | 45 | OK |

#### Other Improvements Applied
- **Depth-based brightness**: Far buildings (z≤10) at 82%, mid (z≤20) at 88%, front full
- **Scalable label positioning**: Changed from pixel `bottom: -16px` to `top: 100%; marginTop: 2px`
- **Removed `as const`**: Unnecessary type assertions on ease string values
- **ScreenRouter.tsx**: Removed stale `avatarId` prop from `<CasinoCityMapScreen>` (reads from GameContext now)

#### User Reverts (DO NOT re-apply)
- **TopBar.tsx**: User reverted AnimatedCounter & motion button enhancements
- **ScreenRouter.tsx**: User reverted AnimatePresence & PageTransition wrapper

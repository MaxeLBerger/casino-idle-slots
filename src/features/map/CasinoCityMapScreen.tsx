import { useCallback, useMemo } from 'react';
import { m } from 'framer-motion';
import { toast } from 'sonner';
import { Lock } from '@phosphor-icons/react';

import { MAP_BUILDINGS } from '@/constants/map.constants';
import { AVATAR_ASSETS } from '@/constants/avatar.constants';
import { AvatarId } from '@/types';
import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { MapBuilding, MapBuildingId } from '@/types/map.types';
import { GameScreen } from '@/types/navigation.types';
import { AssetImage } from '@/components/ui/asset-image';
import { WORKER_CONFIGS, getWorkerUpgradeCost } from '@/constants/workers.constants';
import { canUnlockWorker } from '@/hooks/game/useGameLoop';
import { canPrestige } from '@/lib/prestige';
import { MapHud } from './MapHud';

// ============================================================================
// Building Layout Configuration
// ============================================================================
// Container is 9:16 portrait (aspectRatio: '9 / 16').
//   x, y  — CENTER position as % of container (0–100)
//   w     — image width as % of container width
//   h     — image height as % of container height
//   z     — z-index for depth ordering (higher z → rendered on top)
//
// Aspect-ratio rules (w% → h%):
//   Square images (1:1):    h = w × 0.5625
//   Portrait images (2:3):  h = w × 0.84375
// ============================================================================

interface BuildingLayout {
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}

// Vier Tiefenbänder statt frei gestreuter Positionen. Innerhalb eines Bandes
// überlappen sich die Gebäude nicht mehr — die alten Werte ließen Worker HQ,
// Emerald und Dragon sowie Classic und Boutique ineinanderlaufen, was den
// "zusammengewürfelten" Eindruck ausgemacht hat. Die Breite wächst nach vorn,
// das liefert die Tiefenstaffelung.
const BUILDING_LAYOUT: Record<MapBuildingId, BuildingLayout> = {
  // === Band A — am weitesten entfernt ===
  casino_sapphire:    { x: 22, y: 20, w: 27, h: 15.2, z: 10 },
  casino_royal:       { x: 76, y: 20, w: 30, h: 16.9, z: 12 },

  // === Band B ===
  facility_worker_hq: { x: 14, y: 40, w: 24, h: 13.5, z: 20 },
  casino_dragon:      { x: 50, y: 40, w: 34, h: 19.1, z: 22 },
  casino_celestial:   { x: 86, y: 40, w: 24, h: 20.3, z: 24 },  // portrait 2:3

  // === Band C ===
  casino_emerald:     { x: 28, y: 58, w: 26, h: 14.6, z: 30 },
  facility_event:     { x: 62, y: 58, w: 27, h: 15.2, z: 32 },

  // === Band D — am nächsten am Betrachter ===
  casino_classic:     { x: 20, y: 76, w: 29, h: 16.3, z: 40 },
  facility_boutique:  { x: 48, y: 76, w: 23, h: 12.9, z: 42 },
  facility_vip:       { x: 80, y: 76, w: 28, h: 15.8, z: 44 },
};

// ============================================================================
// Deterministic star positions (avoid re-randomizing on every render)
// ============================================================================

const STARS = Array.from({ length: 25 }, (_, i) => ({
  id: i,
  size: 1 + ((i * 7 + 3) % 3),
  left: ((i * 37 + 11) % 100),
  top: ((i * 11 + 2) % 12),
  delay: ((i * 13) % 30) / 10,
  duration: 2 + ((i * 11) % 30) / 10,
}));

// ============================================================================
// Bühne
// ============================================================================
// Die Gebäude-Assets sind isometrisch mit eigener Sockelplatte gezeichnet. Ohne
// Bodenebene standen sie vor einem leeren Verlauf und wirkten wie aufgeklebte
// Sticker. Horizont, Skyline und Raster geben ihnen einen Raum.
//
// Der Horizont liegt bewusst weit oben: bei einer Aufsicht von schräg oben
// nimmt die Bodenebene fast das ganze Bild ein — läge er in der Mitte, würde
// die obere Gebäudereihe im Himmel schweben.

const HORIZON_Y = 13; // % der Containerhöhe

/** Deterministische Skyline-Silhouette (viewBox 100×20, Grundlinie unten). */
const SKYLINE_PATH = (() => {
  const heights = [7, 11, 5, 14, 9, 17, 6, 12, 8, 15, 4, 10, 13, 6, 16, 8, 11, 5];
  const w = 100 / heights.length;
  let d = 'M 0 20';
  heights.forEach((h, i) => {
    const x0 = i * w;
    d += ` L ${x0.toFixed(2)} ${(20 - h).toFixed(2)} L ${(x0 + w).toFixed(2)} ${(20 - h).toFixed(2)}`;
  });
  return `${d} L 100 20 Z`;
})();

/**
 * Isometrisches Straßenraster.
 *
 * Bewusst kein Fluchtpunkt-Raster: die Gebäude-Assets sind in 2:1-Isometrie
 * gezeichnet, deren Kanten unter 26,57° laufen. Ein perspektivisches Raster
 * hätte gegen diese Kanten gearbeitet. Zwei Scharen paralleler Linien unter
 * genau diesem Winkel decken sich dagegen mit den Sockelplatten.
 */
const ISO_ANGLE_DEG = 26.57;
const ISO_CELL_PX = 46;

const GROUND_GRID_STYLE = {
  backgroundImage: [
    `repeating-linear-gradient(${ISO_ANGLE_DEG}deg, transparent 0 ${ISO_CELL_PX - 1}px, rgba(167,139,250,0.16) ${ISO_CELL_PX - 1}px ${ISO_CELL_PX}px)`,
    `repeating-linear-gradient(-${ISO_ANGLE_DEG}deg, transparent 0 ${ISO_CELL_PX - 1}px, rgba(103,232,249,0.13) ${ISO_CELL_PX - 1}px ${ISO_CELL_PX}px)`,
  ].join(','),
  // Zum Horizont hin ausblenden, damit das Raster Tiefe suggeriert
  maskImage: 'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.35) 12%, #000 45%, #000 100%)',
  WebkitMaskImage:
    'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.35) 12%, #000 45%, #000 100%)',
} as const;

// ============================================================================
// Component
// ============================================================================

export function CasinoCityMapScreen() {
  const { gameState, setGameState, currentCPS } = useGame();
  const avatarId: AvatarId = gameState?.avatarId ?? 'highRoller';
  const avatarSrc = AVATAR_ASSETS[avatarId];
  const { navigateTo } = useNavigation();

  const handleBuildingClick = useCallback(
    (building: MapBuilding) => {
      if (!gameState) return;

      const lockReason = getBuildingLockReason(building, gameState);
      if (lockReason) {
        const current = building.requiredPrestige
          ? `${gameState.prestigePoints} Prestige-Punkte`
          : `Level ${gameState.level}`;
        toast.info(`${building.name} ist noch gesperrt`, {
          id: 'locked-building',
          description: `Ab ${lockReason}. Du hast ${current}.`,
        });
        return;
      }

      // Casino → select slot machine & navigate
      if (building.type === 'casino' && typeof building.slotMachineIndex === 'number') {
        const slotIndex = building.slotMachineIndex;
        setGameState((prev) => {
          if (!prev) return prev;
          const alreadyUnlocked = prev.unlockedSlotMachines.includes(slotIndex);
          if (prev.currentSlotMachine === slotIndex && alreadyUnlocked) return prev;
          return {
            ...prev,
            currentSlotMachine: slotIndex,
            unlockedSlotMachines: alreadyUnlocked
              ? prev.unlockedSlotMachines
              : [...prev.unlockedSlotMachines, slotIndex],
          };
        });
        navigateTo('SLOT_MACHINE');
        return;
      }

      // Facility → navigate to destination
      const destination = FACILITY_DESTINATIONS[building.id];
      if (destination) {
        navigateTo(destination);
      }
    },
    [gameState, navigateTo, setGameState],
  );

  // Sort buildings by z-index so deeper buildings render first (painter's algorithm)
  const sortedBuildings = useMemo(
    () =>
      [...MAP_BUILDINGS].sort(
        (a, b) => (BUILDING_LAYOUT[a.id]?.z ?? 0) - (BUILDING_LAYOUT[b.id]?.z ?? 0),
      ),
    [],
  );

  return (
    <m.div
      // Füllt die verfügbare Höhe aus und behält dabei 9:16. Vorher blieb unter
      // der Karte ein toter schwarzer Streifen stehen.
      className="relative mx-auto my-auto overflow-hidden max-w-full max-h-full"
      style={{
        aspectRatio: '9 / 16',
        height: '100%',
        maxWidth: 'min(600px, 100%)',
      }}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <h1 className="sr-only">Stadtkarte</h1>

      {/* === Dark city sky gradient === */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, #05011a 0%, #0a0325 22%, #150a3a 40%, #1b0d42 48%, #12072e 58%, #0a0320 74%, #050112 100%)',
        }}
      />

      {/* === Stars === */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {STARS.map((star) => (
          <div
            key={star.id}
            className="absolute rounded-full bg-white/40 animate-pulse"
            style={{
              width: `${star.size}px`,
              height: `${star.size}px`,
              left: `${star.left}%`,
              top: `${star.top}%`,
              animationDelay: `${star.delay}s`,
              animationDuration: `${star.duration}s`,
            }}
          />
        ))}
      </div>

      {/*
        === Ferne Skyline ===
        Eine dunklere Silhouette am Horizont. Sie gibt der Szene Tiefe und einen
        Bezugspunkt — vorher standen die Gebäude vor einem leeren Verlauf und
        wirkten dadurch wie aufgeklebt.
      */}
      <svg
        className="absolute left-0 right-0 w-full pointer-events-none"
        style={{ top: `${HORIZON_Y - 9}%`, height: '11%' }}
        viewBox="0 0 100 20"
        preserveAspectRatio="none"
        aria-hidden
      >
        <defs>
          <linearGradient id="skylineFar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2a1758" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#150a33" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        <path d={SKYLINE_PATH} fill="url(#skylineFar)" />
      </svg>

      {/* === Horizontglühen: die Stadt leuchtet von unten in den Himmel === */}
      <div
        className="absolute inset-x-0 pointer-events-none"
        style={{
          top: `${HORIZON_Y - 10}%`,
          height: '26%',
          background:
            'radial-gradient(ellipse 70% 70% at 50% 38%, rgba(168, 85, 247, 0.28) 0%, rgba(88, 28, 135, 0.12) 50%, transparent 100%)',
        }}
      />

      {/*
        === Bodenebene mit isometrischem Straßenraster ===
        Die Gebäude-Assets sind isometrisch gezeichnet und haben eigene
        Sockelplatten. Ein passendes Raster darunter lässt sie auf etwas stehen,
        statt frei im Bild zu schweben. Die Linien laufen zum Horizont hin
        zusammen und verblassen dorthin.
      */}
      <div
        className="absolute inset-x-0 bottom-0 pointer-events-none overflow-hidden"
        style={{ top: `${HORIZON_Y}%` }}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, #1a0d3d 0%, #140a2f 25%, #0d0620 60%, #070214 100%)',
          }}
        />

        <div className="absolute inset-0" style={GROUND_GRID_STYLE} />

        {/* Nasser Asphalt: eine Aufhellung direkt hinter der vordersten Reihe */}
        <div
          className="absolute inset-x-0 bottom-0 h-2/3"
          style={{
            background:
              'linear-gradient(180deg, transparent 0%, rgba(56, 189, 248, 0.05) 30%, rgba(4, 1, 12, 0.75) 100%)',
          }}
        />
      </div>

      {/* === Vignette, damit die Ränder nicht ausfransen === */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 85% 70% at 50% 45%, transparent 40%, rgba(3,1,10,0.55) 100%)',
        }}
      />

      {/*
        === Building Layer ===
        Die Assets haben echtes Alpha (buildings/cutout/), deshalb braucht es
        hier weder mix-blend-mode noch Kontrast-Tricks, um die früheren
        PNG-Hintergründe loszuwerden.
      */}
      <div className="absolute inset-0">
        {sortedBuildings.map((building, index) => {
          const layout = BUILDING_LAYOUT[building.id];
          if (!layout) return null;

          const lockReason = getBuildingLockReason(building, gameState);
          const isLocked = Boolean(lockReason);
          const isActive = Boolean(
            building.type === 'casino' &&
              typeof building.slotMachineIndex === 'number' &&
              gameState?.currentSlotMachine === building.slotMachineIndex,
          );

          // Depth-based brightness for unlocked buildings
          const depthBrightness = layout.z <= 10 ? 'brightness-[0.82]' : layout.z <= 20 ? 'brightness-[0.88]' : '';

          return (
            /* Positioning wrapper — plain div, no animations */
            <div
              key={building.id}
              className="absolute"
              style={{
                left: `${layout.x}%`,
                top: `${layout.y}%`,
                width: `${layout.w}%`,
                height: `${layout.h}%`,
                transform: 'translate(-50%, -50%)',
                zIndex: layout.z,
              }}
            >
              {/* Animation target — framer-motion handles only animations */}
              <m.button
                type="button"
                onClick={() => handleBuildingClick(building)}
                className={`w-full h-full group ${isLocked ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                initial={{ opacity: 0, y: 14, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  duration: 0.5,
                  delay: 0.15 + index * 0.06,
                  ease: 'easeOut',
                }}
                whileTap={isLocked ? undefined : { scale: 0.93 }}
                whileHover={isLocked ? undefined : { scale: 1.06, y: -3 }}
                aria-label={`${building.name}${isLocked ? ` (${lockReason})` : ''}`}
                aria-disabled={isLocked}
                title={lockReason ?? building.description}
              >
                {/*
                  Lichtschein auf dem Boden. Ohne ihn sitzen die Sockelplatten
                  hart auf dem Raster auf; der Schein bindet sie an die Fläche
                  und wirkt wie Neonlicht auf nassem Asphalt.
                */}
                <div
                  className="absolute left-1/2 -translate-x-1/2 pointer-events-none"
                  style={{
                    bottom: '-14%',
                    width: '120%',
                    height: '34%',
                    background: isLocked
                      ? 'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(148,163,184,0.14) 0%, transparent 70%)'
                      : isActive
                        ? 'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(251,191,36,0.45) 0%, rgba(251,191,36,0.12) 45%, transparent 75%)'
                        : 'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(139,92,246,0.30) 0%, rgba(56,189,248,0.10) 45%, transparent 75%)',
                  }}
                />

                <AssetImage
                  src={building.assetName}
                  alt=""
                  className={`relative w-full h-full object-contain transition-all duration-300 ${
                    isLocked
                      ? 'brightness-[0.45] saturate-[0.2]'
                      : `drop-shadow-[0_10px_20px_rgba(0,0,0,0.55)] ${depthBrightness}`
                  } ${
                    !isLocked
                      ? 'group-hover:brightness-110 group-hover:drop-shadow-[0_6px_24px_rgba(200,180,255,0.2)]'
                      : ''
                  }`}
                  draggable={false}
                  loading="eager"
                />

                {/*
                  Kein Rahmen um die Button-Box mehr: der zeichnete ein
                  abgerundetes Rechteck um das Gebäude und sah aus wie eine
                  Karte statt wie ein Haus an einer Straße. Der aktive Zustand
                  läuft jetzt allein über den Bodenschein und das goldene Label.
                */}
              </m.button>
            </div>
          );
        })}
      </div>

      {/*
        === Overlay-Ebene ===
        Name, Schloss und Aktiv-Badge liegen bewusst außerhalb der geblendeten
        Gebäude-Ebene: `mix-blend-mode: screen` würde ihre dunklen Hintergründe
        wegrechnen und sie unlesbar machen.

        Zweiter Grund für die eigene Ebene: die Namen lagen früher im Button des
        jeweiligen Gebäudes, und weil die Geschwister höhere z-Indizes haben,
        malten sie komplett darüber — "WORKER HQ", "GOLDEN DRAGON" und
        "CLASSIC LOUNGE" waren abgeschnitten.
      */}
      <div className="absolute inset-0 pointer-events-none z-[60]">
        {sortedBuildings.map((building) => {
          const layout = BUILDING_LAYOUT[building.id];
          if (!layout) return null;

          const isLocked = Boolean(getBuildingLockReason(building, gameState));
          const badge = isLocked ? null : getBuildingBadge(building.id, gameState);

          return (
            <div key={`${building.id}-marker`}>
              {badge && (
                <span
                  className="absolute -translate-x-1/2 animate-bounce whitespace-nowrap rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-bold text-[#1a0930] shadow-lg"
                  style={{ left: `${layout.x}%`, top: `${layout.y - layout.h / 2 - 1}%` }}
                >
                  {badge}
                </span>
              )}
              {/* Münzen steigen auf, solange das Personal verdient */}
              {building.id === 'facility_worker_hq' && currentCPS > 0 && (
                <span
                  aria-hidden
                  className="map-coin absolute"
                  style={{ left: `${layout.x + layout.w / 3}%`, top: `${layout.y}%` }}
                />
              )}
              {/*
                Kein separates "Active"-Badge mehr — es stieß mit dem Label des
                Nachbargebäudes zusammen, und der goldene Bodenschein plus das
                goldene Label sagen dasselbe bereits deutlich genug.
              */}

              {/* Schloss mittig auf dem Gebäude */}
              {isLocked && (
                <div
                  className="absolute -translate-x-1/2 -translate-y-1/2 bg-black/70 backdrop-blur-sm rounded-lg px-2.5 py-1.5 flex items-center gap-1.5 shadow-lg border border-white/10"
                  style={{ left: `${layout.x}%`, top: `${layout.y}%` }}
                >
                  <Lock weight="fill" className="w-3.5 h-3.5 text-gray-400" />
                  <span className="whitespace-nowrap text-[10px] font-medium text-gray-300">{getBuildingLockReason(building, gameState)}</span>
                </div>
              )}
            </div>
          );
        })}

        {/*
          Namen in einem zweiten Durchgang, damit sie über allen Schildern und
          Badges liegen — sonst verdeckte etwa das "Locked" von Emerald Suite
          das erste Zeichen von "GOLDEN DRAGON".
        */}
        {sortedBuildings.map((building) => {
          const layout = BUILDING_LAYOUT[building.id];
          if (!layout) return null;

          const isLocked = Boolean(getBuildingLockReason(building, gameState));
          const isActive = Boolean(
            building.type === 'casino' &&
              typeof building.slotMachineIndex === 'number' &&
              gameState?.currentSlotMachine === building.slotMachineIndex,
          );

          return (
            <span
              key={`${building.id}-label`}
              className="absolute -translate-x-1/2 whitespace-nowrap text-[9px] sm:text-[11px] font-semibold tracking-wide uppercase"
              style={{
                left: `${layout.x}%`,
                top: `calc(${layout.y + layout.h / 2}% + 2px)`,
              }}
            >
              <span
                className={`px-1.5 py-0.5 rounded-sm bg-[#05011a]/80 ${
                  isLocked
                    ? 'text-gray-400'
                    : isActive
                      ? 'text-amber-300 drop-shadow-[0_0_6px_rgba(251,191,36,0.7)]'
                      : 'text-white/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]'
                }`}
              >
                {building.name}
              </span>
            </span>
          );
        })}
      </div>

      <MapHud />

      {/* === Subtle ground detail lines === */}
      <div className="absolute bottom-[8%] left-[5%] right-[5%] h-px bg-white/4 pointer-events-none" />
      <div className="absolute bottom-[12%] left-[10%] right-[10%] h-px bg-white/3 pointer-events-none" />

      {/* === Avatar at bottom center === */}
      {avatarSrc && (
        <m.div
          className="absolute bottom-[2%] left-1/2 -translate-x-1/2 z-50"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.8, ease: 'easeOut' }}
        >
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-linear-to-b from-[#fbbf24] via-[#f97316] to-[#ec4899] p-0.5 shadow-[0_0_24px_rgba(248,250,252,0.6)]">
            <div className="w-full h-full rounded-full bg-[#050317]/95 flex items-center justify-center overflow-hidden">
              <AssetImage
                src={avatarSrc}
                alt="Avatar"
                className="w-full h-full object-contain"
                loading="lazy"
              />
            </div>
          </div>
        </m.div>
      )}
    </m.div>
  );
}

// ============================================================================
// Helpers
// ============================================================================

const FACILITY_DESTINATIONS: Partial<Record<MapBuildingId, GameScreen>> = {
  facility_worker_hq: 'WORKERS_HQ',
  facility_boutique: 'AVATAR_WARDROBE',
  facility_vip: 'PRESTIGE_LOUNGE',
  facility_event: 'DAILY_CHALLENGES',
};

function getBuildingLockReason(
  building: MapBuilding,
  gameState: ReturnType<typeof useGame>['gameState'],
) {
  if (!gameState) return 'Initializing...';
  if (building.requiredPrestige && gameState.prestigePoints < building.requiredPrestige) {
    return `Prestige ${building.requiredPrestige}`;
  }
  if (building.requiredLevel && gameState.level < building.requiredLevel) {
    return `Level ${building.requiredLevel}`;
  }
  return null;
}

/** Hinweis über einem Gebäude, wenn dort gerade etwas zu tun ist. */
function getBuildingBadge(
  id: MapBuildingId,
  gameState: ReturnType<typeof useGame>['gameState'],
): string | null {
  if (id === 'facility_worker_hq') {
    const affordable = Object.keys(WORKER_CONFIGS).some((workerId) => {
      const level = gameState.workers[workerId] ?? 0;
      if (level === 0 && !canUnlockWorker(workerId, gameState.workers, gameState.prestigePoints)) return false;
      return gameState.coins >= getWorkerUpgradeCost(workerId, level);
    });
    return affordable ? 'Ausbau möglich' : null;
  }
  if (id === 'facility_event' && gameState.dailyChallengeCompleted && !gameState.dailyChallengeClaimed) {
    return 'Belohnung';
  }
  if (id === 'facility_vip' && canPrestige(gameState)) return 'Prestige bereit';
  return null;
}

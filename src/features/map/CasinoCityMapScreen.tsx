import { useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Lock } from '@phosphor-icons/react';

import { MAP_BUILDINGS } from '@/constants/map.constants';
import { AVATAR_ASSETS } from '@/constants/avatar.constants';
import { AvatarId } from '@/types';
import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { MapBuilding, MapBuildingId } from '@/types/map.types';
import { GameScreen } from '@/types/navigation.types';
import { AssetImage } from '@/components/ui/asset-image';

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

const BUILDING_LAYOUT: Record<MapBuildingId, BuildingLayout> = {
  // === TOP ROW — furthest away ===
  casino_sapphire:    { x: 17, y: 16, w: 30, h: 17,   z: 10 },
  casino_royal:       { x: 74, y: 15, w: 36, h: 20,   z: 10 },

  // === MIDDLE ROW ===
  facility_worker_hq: { x: 13, y: 42, w: 24, h: 14,   z: 20 },
  casino_dragon:      { x: 48, y: 34, w: 42, h: 24,   z: 25 },
  casino_emerald:     { x: 30, y: 48, w: 24, h: 14,   z: 30 },
  casino_celestial:   { x: 84, y: 40, w: 26, h: 22,   z: 20 },  // portrait 2:3

  // === BOTTOM ROW — closest to viewer ===
  casino_classic:     { x: 20, y: 66, w: 30, h: 17,   z: 40 },
  facility_boutique:  { x: 40, y: 76, w: 22, h: 12,   z: 50 },
  facility_event:     { x: 56, y: 64, w: 28, h: 16,   z: 40 },
  facility_vip:       { x: 84, y: 72, w: 28, h: 16,   z: 45 },
};

// ============================================================================
// Deterministic star positions (avoid re-randomizing on every render)
// ============================================================================

const STARS = Array.from({ length: 25 }, (_, i) => ({
  id: i,
  size: 1 + ((i * 7 + 3) % 3),
  left: ((i * 37 + 11) % 100),
  top: ((i * 23 + 7) % 40),
  delay: ((i * 13) % 30) / 10,
  duration: 2 + ((i * 11) % 30) / 10,
}));

// ============================================================================
// Component
// ============================================================================

export function CasinoCityMapScreen() {
  const { gameState, setGameState } = useGame();
  const avatarId: AvatarId = gameState?.avatarId ?? 'highRoller';
  const avatarSrc = AVATAR_ASSETS[avatarId];
  const { navigateTo } = useNavigation();

  const handleBuildingClick = useCallback(
    (building: MapBuilding) => {
      if (!gameState) return;

      const lockReason = getBuildingLockReason(building, gameState);
      if (lockReason) return;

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
    <motion.div
      className="relative w-full mx-auto overflow-hidden"
      style={{
        aspectRatio: '9 / 16',
        maxWidth: '600px',
        maxHeight: '90vh',
      }}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* === Dark city sky gradient === */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, #05011a 0%, #0b0326 25%, #100630 45%, #0d0425 65%, #08021c 85%, #030110 100%)',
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

      {/* === Atmospheric fog / glow at middle === */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 80% 30% at 50% 50%, rgba(100, 60, 180, 0.08) 0%, transparent 100%)',
        }}
      />

      {/* === Ground gradient at bottom === */}
      <div
        className="absolute bottom-0 left-0 right-0 h-[20%] pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, transparent 0%, rgba(8,3,15,0.5) 40%, rgba(12,5,25,0.85) 100%)',
        }}
      />

      {/*
        === Building Layer ===
        Der Blend-Modus sitzt auf der Ebene, nicht auf den einzelnen Bildern:
        jeder animierte Button bildet durch seinen Framer-Motion-Transform einen
        eigenen Stacking-Context, gegen den ein `mix-blend-mode` am Bild nur
        Transparenz vorfindet — die schwarzen PNG-Hintergründe blieben dadurch
        als Kästen stehen. Diese Ebene hat weder z-index noch Transform und
        blendet deshalb gegen den Himmel darunter.

        Alles, was lesbar bleiben muss (Schloss, Badge, Name), liegt in der
        Overlay-Ebene weiter unten und wird bewusst nicht mitgeblendet.
      */}
      <div className="absolute inset-0" style={{ mixBlendMode: 'screen' }}>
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
              <motion.button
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
                aria-label={`${building.name}${isLocked ? ' (locked)' : ''}`}
                aria-disabled={isLocked}
                title={lockReason ?? building.description}
              >
                <AssetImage
                  src={building.assetName}
                  alt=""
                  className={`w-full h-full object-contain transition-all duration-300 ${
                    isLocked
                      ? 'brightness-[0.45] saturate-0'
                      : `drop-shadow-[0_6px_16px_rgba(0,0,0,0.7)] ${depthBrightness}`
                  } ${
                    !isLocked
                      ? 'group-hover:brightness-110 group-hover:drop-shadow-[0_6px_24px_rgba(200,180,255,0.2)]'
                      : ''
                  }`}
                  draggable={false}
                  loading="eager"
                />

                {/* Active glow behind building */}
                {isActive && !isLocked && (
                  <div
                    className="absolute -inset-1.5 rounded-xl pointer-events-none animate-pulse"
                    style={{
                      boxShadow:
                        '0 0 24px 8px rgba(251, 191, 36, 0.35), 0 0 48px 16px rgba(251, 191, 36, 0.15)',
                    }}
                  />
                )}
              </motion.button>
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
          const isActive = Boolean(
            building.type === 'casino' &&
              typeof building.slotMachineIndex === 'number' &&
              gameState?.currentSlotMachine === building.slotMachineIndex,
          );

          return (
            <div key={`${building.id}-marker`}>
              {/* Aktiv-Badge über dem Gebäude */}
              {isActive && !isLocked && (
                <div
                  className="absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-0.5 text-[10px] font-bold bg-linear-to-r from-amber-400 to-orange-400 text-black rounded-full shadow-lg whitespace-nowrap animate-pulse"
                  style={{ left: `${layout.x}%`, top: `${layout.y - layout.h / 2}%` }}
                >
                  Active
                </div>
              )}

              {/* Schloss mittig auf dem Gebäude */}
              {isLocked && (
                <div
                  className="absolute -translate-x-1/2 -translate-y-1/2 bg-black/70 backdrop-blur-sm rounded-lg px-2.5 py-1.5 flex items-center gap-1.5 shadow-lg border border-white/10"
                  style={{ left: `${layout.x}%`, top: `${layout.y}%` }}
                >
                  <Lock weight="fill" className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-[10px] font-medium text-gray-300">Locked</span>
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

      {/* === Subtle ground detail lines === */}
      <div className="absolute bottom-[8%] left-[5%] right-[5%] h-px bg-white/4 pointer-events-none" />
      <div className="absolute bottom-[12%] left-[10%] right-[10%] h-px bg-white/3 pointer-events-none" />

      {/* === Avatar at bottom center === */}
      {avatarSrc && (
        <motion.div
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
        </motion.div>
      )}
    </motion.div>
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
    return `Requires Prestige ${building.requiredPrestige}`;
  }
  if (building.requiredLevel && gameState.level < building.requiredLevel) {
    return `Requires Level ${building.requiredLevel}`;
  }
  return null;
}


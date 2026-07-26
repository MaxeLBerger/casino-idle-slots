/**
 * CasinoCityMapScreen - Refactored with Responsive Hotspots
 * 
 * This component uses the fixed aspect ratio + percentage positioning approach
 * to ensure hotspots align perfectly at any screen size.
 * 
 * Key features:
 * - Container maintains 9:16 aspect ratio (matches background image)
 * - Hotspots use percentage positioning relative to container
 * - Perfect alignment at any screen size (360px to 1440px+)
 * - WCAG 2.2 compliant touch targets (44x44px minimum)
 */

import { useCallback, useMemo } from 'react';
import { Lock } from '@phosphor-icons/react';

import {
  ResponsiveMapContainer,
  MapHotspot,
  HotspotBadge,
  HotspotGlow,
} from '@/components/Map/ResponsiveMapContainer';
import {
  MAP_BUILDINGS,
  MAP_CONFIG,
  MAP_ASPECT_RATIO,
  BUILDING_HOTSPOT_SIZES,
  FACILITY_DESTINATIONS,
} from '@/constants/map.constants.new';
import { AVATAR_ASSETS } from '@/constants/avatar.constants';
import { AvatarId } from '@/types';
import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { MapBuilding } from '@/types/map.types';
import { getAssetPath } from '@/lib/utils';
import { AssetImage } from '@/components/ui/asset-image';

// ============================================================================
// Debug Mode - Set to true to see hotspot boundaries
// ============================================================================

const DEBUG_HOTSPOTS = false;

// ============================================================================
// Main Component
// ============================================================================

export function CasinoCityMapScreen() {
  const { gameState, setGameState } = useGame();
  const { navigateTo } = useNavigation();
  
  const avatarId: AvatarId = gameState?.avatarId ?? 'highRoller';
  const avatarSrc = AVATAR_ASSETS[avatarId];

  // Sort buildings by Y position for proper depth ordering
  const sortedBuildings = useMemo(
    () => [...MAP_BUILDINGS].sort((a, b) => a.position.y - b.position.y),
    []
  );

  const handleBuildingClick = useCallback((building: MapBuilding) => {
    if (!gameState) return;

    const lockReason = getBuildingLockReason(building, gameState);
    if (lockReason) return;

    // Handle casino buildings
    if (building.type === 'casino' && typeof building.slotMachineIndex === 'number') {
      const slotIndex = building.slotMachineIndex;
      
      setGameState(prev => {
        if (!prev) return prev;
        const alreadyUnlocked = prev.unlockedSlotMachines.includes(slotIndex);
        if (prev.currentSlotMachine === slotIndex && alreadyUnlocked) {
          return prev;
        }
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

    // Handle facility buildings
    const destination = FACILITY_DESTINATIONS[building.id];
    if (destination) {
      navigateTo(destination);
    }
  }, [gameState, navigateTo, setGameState]);

  return (
    <div className="w-full h-full flex items-center justify-center bg-[#02010d] p-2">
      <ResponsiveMapContainer
        backgroundSrc={getAssetPath(MAP_CONFIG.backgroundAsset)}
        aspectRatio={MAP_ASPECT_RATIO}
        alt="Casino City Map"
        maxWidth="600px"
        maxHeight="calc(100vh - 1rem)"
        className="rounded-xl shadow-2xl border border-white/10"
      >
        {/* Building Hotspots */}
        {sortedBuildings.map((building) => (
          <BuildingHotspot
            key={building.id}
            building={building}
            gameState={gameState}
            onClick={() => handleBuildingClick(building)}
            debug={DEBUG_HOTSPOTS}
          />
        ))}

        {/* Avatar at bottom */}
        <AvatarIndicator src={avatarSrc} />
      </ResponsiveMapContainer>
    </div>
  );
}

// ============================================================================
// Building Hotspot Component
// ============================================================================

interface BuildingHotspotProps {
  building: MapBuilding;
  gameState: ReturnType<typeof useGame>['gameState'];
  onClick: () => void;
  debug?: boolean;
}

function BuildingHotspot({ building, gameState, onClick, debug }: BuildingHotspotProps) {
  const lockReason = getBuildingLockReason(building, gameState);
  const isLocked = Boolean(lockReason);
  const isActive = Boolean(
    building.type === 'casino' &&
    typeof building.slotMachineIndex === 'number' &&
    gameState?.currentSlotMachine === building.slotMachineIndex
  );

  const hotspotSize = BUILDING_HOTSPOT_SIZES[building.id];

  return (
    <MapHotspot
      hotspot={{
        id: building.id,
        position: building.position,
        size: { width: hotspotSize.width, height: hotspotSize.height },
        zIndex: Math.floor(building.position.y),
      }}
      onClick={onClick}
      disabled={isLocked}
      ariaLabel={`${building.name}${isLocked ? ' (locked)' : ''}`}
      title={lockReason ?? building.description}
      className="group"
      debug={debug}
    >
      {/* Hover glow effect */}
      {!isLocked && <HotspotGlow active={isActive} />}

      {/* Active badge */}
      {isActive && !isLocked && (
        <HotspotBadge variant="active">Active</HotspotBadge>
      )}

      {/* Lock indicator */}
      {isLocked && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1">
          <div className="bg-black/80 backdrop-blur-sm rounded-lg px-2 py-1 flex items-center gap-1 shadow-lg border border-white/10">
            <Lock weight="fill" className="w-3 h-3 text-gray-400" />
            <span className="text-[9px] font-medium text-gray-300">Locked</span>
          </div>
        </div>
      )}

      {/* Building name label (visible on hover) */}
      <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
        <div className="bg-black/90 text-white text-[10px] px-2 py-1 rounded whitespace-nowrap shadow-lg">
          {building.name}
        </div>
      </div>
    </MapHotspot>
  );
}

// ============================================================================
// Avatar Indicator
// ============================================================================

interface AvatarIndicatorProps {
  src: string | undefined;
}

function AvatarIndicator({ src }: AvatarIndicatorProps) {
  if (!src) return null;

  return (
    <div 
      className="absolute pointer-events-none"
      style={{
        left: '50%',
        bottom: '5%',
        transform: 'translateX(-50%)',
        zIndex: 100,
      }}
    >
      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-b from-[#fbbf24] via-[#f97316] to-[#ec4899] p-[2px] shadow-[0_0_24px_rgba(248,250,252,0.75)]">
        <div className="w-full h-full rounded-full bg-[#050317]/95 flex items-center justify-center overflow-hidden">
          <AssetImage
            src={src}
            alt="Avatar"
            className="w-full h-full object-contain"
            loading="lazy"
          />
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Utility Functions
// ============================================================================

function getBuildingLockReason(
  building: MapBuilding, 
  gameState: ReturnType<typeof useGame>['gameState']
): string | null {
  if (!gameState) {
    return 'Initializing...';
  }
  if (building.requiredPrestige && gameState.prestigePoints < building.requiredPrestige) {
    return `Requires Prestige ${building.requiredPrestige}`;
  }
  if (building.requiredLevel && gameState.level < building.requiredLevel) {
    return `Requires Level ${building.requiredLevel}`;
  }
  return null;
}

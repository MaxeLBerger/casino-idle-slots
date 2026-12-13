/**
 * Map Building Constants - Responsive Hotspot Edition
 * 
 * All positions are measured as percentages relative to the background image.
 * These work perfectly at ANY screen size because the map container 
 * maintains the same 9:16 aspect ratio as the background image.
 * 
 * HOW TO MEASURE:
 * 1. Open map_background.webp in an image editor
 * 2. Find the CENTER of each building
 * 3. Convert pixel coordinates to percentages:
 *    x% = (pixelX / imageWidth) * 100
 *    y% = (pixelY / imageHeight) * 100
 * 4. Estimate bounding box for hotspot size
 * 
 * ACCESSIBILITY:
 * - Minimum width: 12.5% (~44px on 360px screen)
 * - Minimum height: 7% (~44px on 640px screen)
 */

import { MapBuilding, MapBuildingId, MapConfig } from '@/types/map.types';
import type { Hotspot, HotspotSize } from '@/components/Map/ResponsiveMapContainer';

// ============================================================================
// Map Configuration
// ============================================================================

export const MAP_CONFIG: MapConfig = {
  /** Original image width in pixels (for reference only) */
  width: 1080,
  /** Original image height in pixels (for reference only) */
  height: 1920,
  /** Path to background image */
  backgroundAsset: '/assets/buildings/map_background.webp',
};

/** Aspect ratio of the map (width:height) */
export const MAP_ASPECT_RATIO = '9/16';

// ============================================================================
// Building Asset Paths
// ============================================================================

export const MAP_BUILDING_ASSETS: Record<MapBuildingId, string> = {
  casino_classic: '/assets/buildings/building_classic.webp',
  casino_sapphire: '/assets/buildings/building_sapphire.webp',
  casino_emerald: '/assets/buildings/building_emerald.webp',
  casino_royal: '/assets/buildings/building_royal.webp',
  casino_celestial: '/assets/buildings/building_celestial.webp',
  casino_dragon: '/assets/buildings/building_dragon.webp',
  facility_worker_hq: '/assets/buildings/building_worker_hq.webp',
  facility_boutique: '/assets/buildings/building_boutique.webp',
  facility_vip: '/assets/buildings/building_vip_lounge.webp',
  facility_event: '/assets/buildings/building_event_plaza.webp',
};

// ============================================================================
// Hotspot Sizes - Tuned to match actual building footprints
// ============================================================================

/**
 * Hotspot sizes as percentage of container dimensions.
 * Width% is relative to container width, Height% is relative to container height.
 * 
 * IMPORTANT: Since the container is 9:16 (portrait), a 10% width appears
 * larger than a 10% height. Adjust accordingly.
 */
export const BUILDING_HOTSPOT_SIZES: Record<MapBuildingId, HotspotSize> = {
  // === Casinos ===
  casino_classic: { width: 22, height: 8 },      // Wide "CLASSIC" building
  casino_sapphire: { width: 16, height: 10 },    // Blue tower section
  casino_emerald: { width: 14, height: 7 },      // Smaller building
  casino_royal: { width: 24, height: 10 },       // Large "CASINO SLOTS" building
  casino_celestial: { width: 18, height: 9 },    // Purple dome
  casino_dragon: { width: 28, height: 10 },      // Wide golden temple centerpiece
  
  // === Facilities ===
  facility_worker_hq: { width: 14, height: 12 }, // Tall cyan tower
  facility_boutique: { width: 14, height: 7 },   // Small shop
  facility_vip: { width: 18, height: 8 },        // VIP entrance
  facility_event: { width: 20, height: 7 },      // Wide fountain
};

// ============================================================================
// Building Positions - Precisely measured from background image
// ============================================================================

/**
 * All positions are percentages from top-left corner of the image.
 * x: 0 = left edge, 100 = right edge
 * y: 0 = top edge, 100 = bottom edge
 * 
 * Measurements taken from 1080x1920 source image.
 */
export const MAP_BUILDINGS: MapBuilding[] = [
  // =========================================================================
  // TOP ROW (y: 20-35%)
  // =========================================================================
  
  {
    id: 'casino_sapphire',
    name: 'Sapphire Room',
    description: 'Modern luxury with a cool touch.',
    type: 'casino',
    position: { x: 20, y: 22 },        // Top-left blue tower
    scale: 1.0,
    assetName: MAP_BUILDING_ASSETS.casino_sapphire,
    slotMachineIndex: 1,
    requiredPrestige: 5,
  },

  {
    id: 'casino_royal',
    name: 'Royal Palace',
    description: 'Fit for a king. Majestic rewards await.',
    type: 'casino',
    position: { x: 78, y: 28 },        // Top-right "CASINO SLOTS" neon
    scale: 1.1,
    assetName: MAP_BUILDING_ASSETS.casino_royal,
    slotMachineIndex: 3,
    requiredPrestige: 15,
  },

  // =========================================================================
  // MIDDLE ROW (y: 45-60%)
  // =========================================================================

  {
    id: 'facility_worker_hq',
    name: 'Worker HQ',
    description: 'Manage your idle workforce here.',
    type: 'facility',
    position: { x: 15, y: 48 },        // Left side cyan tower
    scale: 0.85,
    assetName: MAP_BUILDING_ASSETS.facility_worker_hq,
  },

  {
    id: 'casino_dragon',
    name: 'Golden Dragon',
    description: 'Legendary luck and fortune.',
    type: 'casino',
    position: { x: 50, y: 50 },        // CENTER - golden temple
    scale: 1.3,
    assetName: MAP_BUILDING_ASSETS.casino_dragon,
    slotMachineIndex: 5,
    requiredPrestige: 50,
  },

  {
    id: 'casino_celestial',
    name: 'Celestial Deck',
    description: 'Wins that are out of this world.',
    type: 'casino',
    position: { x: 85, y: 52 },        // Right side purple dome
    scale: 1.15,
    assetName: MAP_BUILDING_ASSETS.casino_celestial,
    slotMachineIndex: 4,
    requiredPrestige: 20,
  },

  {
    id: 'casino_emerald',
    name: 'Emerald Suite',
    description: 'High stakes for the serious player.',
    type: 'casino',
    position: { x: 32, y: 58 },        // Left of dragon, lower
    scale: 1.05,
    assetName: MAP_BUILDING_ASSETS.casino_emerald,
    slotMachineIndex: 2,
    requiredPrestige: 10,
  },

  // =========================================================================
  // BOTTOM ROW (y: 70-85%)
  // =========================================================================

  {
    id: 'casino_classic',
    name: 'Classic Lounge',
    description: 'Where it all began. Retro vibes and classic wins.',
    type: 'casino',
    position: { x: 18, y: 76 },        // Bottom-left red/gold "CLASSIC"
    scale: 1.0,
    assetName: MAP_BUILDING_ASSETS.casino_classic,
    slotMachineIndex: 0,
    requiredPrestige: 0,
  },

  {
    id: 'facility_event',
    name: 'Event Plaza',
    description: 'Check out current events and challenges.',
    type: 'facility',
    position: { x: 50, y: 72 },        // Bottom-center fountain
    scale: 1.1,
    assetName: MAP_BUILDING_ASSETS.facility_event,
  },

  {
    id: 'facility_boutique',
    name: 'Luxury Boutique',
    description: 'Spend your diamonds on exclusive items.',
    type: 'facility',
    position: { x: 35, y: 82 },        // Between classic and fountain
    scale: 0.9,
    assetName: MAP_BUILDING_ASSETS.facility_boutique,
  },

  {
    id: 'facility_vip',
    name: 'VIP Lounge',
    description: 'Exclusive club for top-tier players.',
    type: 'facility',
    position: { x: 82, y: 78 },        // Bottom-right gold archway
    scale: 0.95,
    assetName: MAP_BUILDING_ASSETS.facility_vip,
  },
];

// ============================================================================
// Helper: Convert MapBuilding to Hotspot format
// ============================================================================

/**
 * Converts a MapBuilding to the Hotspot format used by ResponsiveMapContainer.
 * This bridges the legacy data structure with the new component API.
 */
export function buildingToHotspot(building: MapBuilding): Hotspot {
  const size = BUILDING_HOTSPOT_SIZES[building.id];
  
  return {
    id: building.id,
    position: {
      x: building.position.x,
      y: building.position.y,
    },
    size: {
      width: size.width,
      height: size.height,
    },
    // Z-index based on y-position for natural depth ordering
    zIndex: Math.floor(building.position.y),
  };
}

/**
 * Pre-computed hotspots for all buildings.
 * Use this with ResponsiveMapContainer for optimal performance.
 */
export const BUILDING_HOTSPOTS: Hotspot[] = MAP_BUILDINGS.map(buildingToHotspot);

// ============================================================================
// Facility Navigation Mapping
// ============================================================================

import { GameScreen } from '@/types/navigation.types';

export const FACILITY_DESTINATIONS: Partial<Record<MapBuildingId, GameScreen>> = {
  facility_worker_hq: 'WORKERS_HQ',
  facility_boutique: 'AVATAR_WARDROBE',
  facility_vip: 'PRESTIGE_LOUNGE',
  facility_event: 'SOCIAL_HUB',
};

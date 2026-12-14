/**
 * Map System Constants
 * Konfiguration der Map-Gebäude und Positionen
 */

import { MapBuilding, MapBuildingId, MapConfig } from '@/types/map.types';

export const MAP_CONFIG: MapConfig = {
  width: 1920,
  height: 1080,
  backgroundAsset: '/assets/buildings/map_background.webp',
};

/**
 * Freigestellte Gebäude mit echtem Alphakanal.
 *
 * Die Originale unter buildings/*.png sind voll deckend (Alpha 255) mit flachen
 * dunkelvioletten Hintergründen — auf der Karte standen sie dadurch als
 * sichtbare Rechtecke im Himmel. Die Versionen in buildings/cutout/ wurden per
 * kantenbegrenztem Flood-Fill freigestellt (scripts/cutout-buildings.mjs); die
 * Originale bleiben als Quelle liegen.
 */
export const MAP_BUILDING_ASSETS: Record<MapBuildingId, string> = {
  casino_classic: '/assets/buildings/cutout/building_classic.webp',
  casino_sapphire: '/assets/buildings/cutout/building_sapphire.webp',
  casino_emerald: '/assets/buildings/cutout/building_emerald.webp',
  casino_royal: '/assets/buildings/cutout/building_royal.webp',
  casino_celestial: '/assets/buildings/cutout/building_celestial.webp',
  casino_dragon: '/assets/buildings/cutout/building_dragon.webp',
  facility_worker_hq: '/assets/buildings/cutout/building_worker_hq.webp',
  facility_boutique: '/assets/buildings/cutout/building_boutique.webp',
  facility_vip: '/assets/buildings/cutout/building_vip_lounge.webp',
  facility_event: '/assets/buildings/cutout/building_event_plaza.webp',
};

/**
 * Das Gebäude-Icon zum jeweiligen Automaten — damit die Assets auch außerhalb
 * der Karte auftauchen (Slot-Header), ohne dort mit ihr zu konkurrieren.
 */
export function getBuildingAssetForSlot(slotMachineIndex: number): string | undefined {
  const building = MAP_BUILDINGS.find(
    (b) => b.type === 'casino' && b.slotMachineIndex === slotMachineIndex,
  );
  return building?.assetName;
}

/**
 * Building Positions - Precisely aligned to integrated background image
 * Measured from actual screenshot - each building has distinct position
 */
export const MAP_BUILDINGS: MapBuilding[] = [
  // === SAPPHIRE - Tall cyan tower (top-left) ===
  {
    id: 'casino_sapphire',
    name: 'Sapphire Room',
    description: 'Moderner Luxus mit kühlem Glanz.',
    type: 'casino',
    position: { x: 20, y: 15 },
    scale: 1.0,
    assetName: MAP_BUILDING_ASSETS.casino_sapphire,
    slotMachineIndex: 1,
    requiredPrestige: 5,
  },

  // === ROYAL - CASINO SLOTS neon building (top-right) ===
  {
    id: 'casino_royal',
    name: 'Royal Palace',
    description: 'Königlich. Prächtige Gewinne warten.',
    type: 'casino',
    position: { x: 74, y: 20 },
    scale: 1.1,
    assetName: MAP_BUILDING_ASSETS.casino_royal,
    slotMachineIndex: 3,
    requiredPrestige: 15,
  },

  // === DRAGON - Golden temple (center) ===
  {
    id: 'casino_dragon',
    name: 'Golden Dragon',
    description: 'Legendäres Glück und Reichtum.',
    type: 'casino',
    position: { x: 50, y: 37 },
    scale: 1.3,
    assetName: MAP_BUILDING_ASSETS.casino_dragon,
    slotMachineIndex: 5,
    requiredPrestige: 50,
  },

  // === EMERALD - Gray buildings (left of dragon, behind) ===
  {
    id: 'casino_emerald',
    name: 'Emerald Suite',
    description: 'Hohe Einsätze für ernsthafte Spieler.',
    type: 'casino',
    position: { x: 36, y: 50 },
    scale: 1.05,
    assetName: MAP_BUILDING_ASSETS.casino_emerald,
    slotMachineIndex: 2,
    requiredPrestige: 10,
  },

  // === CELESTIAL - Purple galaxy dome (right side) ===
  {
    id: 'casino_celestial',
    name: 'Celestial Deck',
    description: 'Gewinne, die alles übertreffen.',
    type: 'casino',
    position: { x: 84, y: 44 },
    scale: 1.15,
    assetName: MAP_BUILDING_ASSETS.casino_celestial,
    slotMachineIndex: 4,
    requiredPrestige: 20,
  },

  // === CLASSIC - Red/gold neon (bottom-left) ===
  {
    id: 'casino_classic',
    name: 'Classic Lounge',
    description: 'Hier hat alles begonnen. Retro-Flair und klassische Gewinne.',
    type: 'casino',
    position: { x: 24, y: 70 },
    scale: 1.0,
    assetName: MAP_BUILDING_ASSETS.casino_classic,
    slotMachineIndex: 0,
    requiredPrestige: 0,
  },

  // === WORKER HQ - Office buildings (left side, middle) ===
  {
    id: 'facility_worker_hq',
    name: 'Worker HQ',
    description: 'Hier verwaltest du dein Personal.',
    type: 'facility',
    position: { x: 14, y: 49 },
    scale: 0.85,
    assetName: MAP_BUILDING_ASSETS.facility_worker_hq,
  },

  // === EVENT PLAZA - Blue fountain (bottom-center) ===
  {
    id: 'facility_event',
    name: 'Event Plaza',
    description: 'Aktuelle Events und Herausforderungen.',
    type: 'facility',
    position: { x: 52, y: 68 },
    scale: 1.1,
    assetName: MAP_BUILDING_ASSETS.facility_event,
  },

  // === VIP - Gold archway (bottom-right) ===
  {
    id: 'facility_vip',
    name: 'VIP Lounge',
    description: 'Exklusiver Club für Spitzenspieler.',
    type: 'facility',
    position: { x: 84, y: 76 },
    scale: 0.95,
    assetName: MAP_BUILDING_ASSETS.facility_vip,
  },

  // === BOUTIQUE - Small purple shop (bottom, between classic and fountain) ===
  {
    id: 'facility_boutique',
    name: 'Luxury Boutique',
    description: 'Gib deine Diamanten für exklusive Artikel aus.',
    type: 'facility',
    position: { x: 38, y: 80 },
    scale: 0.9,
    assetName: MAP_BUILDING_ASSETS.facility_boutique,
  },
];


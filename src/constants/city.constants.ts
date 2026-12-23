/**
 * Die gemalte Stadt als Karte: wo im Bild welches Haus steht. Alle Werte in Prozent des Bildes
 * (1200 x 2136, `scripts/compose-city.py`). Namen, Freischaltung und Ziele stehen in
 * map.constants.ts.
 */
import type { MapBuildingId } from '@/types/map.types';

export const CITY_IMAGE = '/assets/buildings/city.webp';
export const CITY_IMAGE_BLUR = '/assets/buildings/city_blur.webp';
/** Breite geteilt durch Höhe des Bildes. */
export const CITY_RATIO = 1200 / 2136;

export interface CitySpot {
  /** Antippbare Fläche des Hauses: links, oben, Breite, Höhe. */
  area: readonly [x: number, y: number, w: number, h: number];
  /** Mitte des Schilds. */
  sign: readonly [x: number, y: number];
  /** Quadratischer Bildausschnitt für die Infokarte: links, oben, Breite. */
  crop: readonly [x: number, y: number, w: number];
}

/** Reihenfolge = Zeichenreihenfolge, von hinten nach vorn. */
export const CITY_SPOTS: Record<MapBuildingId, CitySpot> = {
  casino_emerald: { area: [40, 9, 21, 25], sign: [50, 31.5], crop: [36, 8, 28] },
  casino_sapphire: { area: [10, 5, 28, 38], sign: [24, 41.5], crop: [6, 7, 36] },
  casino_royal: { area: [62, 6, 38, 37], sign: [78, 41], crop: [62, 9, 38] },
  casino_dragon: { area: [32, 34, 37, 24], sign: [50, 55.5], crop: [31, 33, 38] },
  facility_worker_hq: { area: [0, 41, 29, 27], sign: [19, 65.5], crop: [0, 42, 32] },
  casino_celestial: { area: [71, 41, 29, 25], sign: [81, 64], crop: [70, 41, 30] },
  facility_event: { area: [30, 63, 41, 17], sign: [50.5, 78.5], crop: [33, 63, 34] },
  casino_classic: { area: [0, 68, 21, 24], sign: [20, 90], crop: [0, 71, 34] },
  facility_boutique: { area: [21, 73, 16, 15], sign: [31, 84.5], crop: [19, 73, 17] },
  facility_vip: { area: [70, 66, 30, 26], sign: [80, 90], crop: [69, 70, 31] },
};

/** Abdunklung über gesperrten Häusern: Mitte x/y, Breite, Höhe. */
export const CITY_SHADES: Partial<Record<MapBuildingId, readonly [number, number, number, number]>> = {
  casino_sapphire: [23.5, 25, 42, 44],
  casino_emerald: [50, 22, 28, 32],
  casino_royal: [82, 24, 50, 44],
  casino_dragon: [50.5, 46, 50, 29],
  casino_celestial: [87, 54, 42, 29],
};

/** Lichter, die atmen oder flackern: Mitte x/y, Breite, Höhe, Farbe, Dauer in Sekunden. */
export const CITY_LIGHTS: readonly {
  id: MapBuildingId;
  box: readonly [number, number, number, number];
  color: string;
  seconds: number;
  flicker?: boolean;
}[] = [
  { id: 'casino_classic', box: [10, 78.5, 40, 12], color: 'rgba(255, 138, 43, 0.5)', seconds: 5, flicker: true },
  { id: 'casino_dragon', box: [50.5, 47, 40, 19], color: 'rgba(255, 181, 59, 0.38)', seconds: 3.6 },
  { id: 'facility_event', box: [51, 72, 30, 12], color: 'rgba(127, 233, 255, 0.55)', seconds: 2.2 },
  { id: 'facility_vip', box: [84, 80, 30, 14], color: 'rgba(255, 207, 102, 0.44)', seconds: 4.4 },
  { id: 'facility_boutique', box: [27, 81, 20, 11], color: 'rgba(232, 92, 255, 0.42)', seconds: 4 },
  { id: 'casino_sapphire', box: [23.5, 14, 32, 16], color: 'rgba(72, 240, 240, 0.42)', seconds: 4.8 },
  { id: 'casino_emerald', box: [50, 13.5, 22, 13], color: 'rgba(60, 255, 150, 0.4)', seconds: 4.2 },
  { id: 'casino_royal', box: [71, 37, 30, 14], color: 'rgba(80, 240, 235, 0.42)', seconds: 6, flicker: true },
  { id: 'casino_celestial', box: [90, 58, 34, 14], color: 'rgba(214, 96, 255, 0.4)', seconds: 3.9 },
];

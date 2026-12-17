import { memo, useCallback, type CSSProperties } from 'react';
import { m } from 'framer-motion';
import { toast } from 'sonner';
import { Lock } from '@phosphor-icons/react';

import { MAP_BUILDINGS } from '@/constants/map.constants';
import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { MapBuilding, MapBuildingId } from '@/types/map.types';
import { GameScreen } from '@/types/navigation.types';
import { AssetImage } from '@/components/ui/asset-image';
import { getBuildingBadge, getBuildingLock, type BuildingBadge, type BuildingLock } from '@/lib/map-status';
import { cn } from '@/lib/utils';
import { MapHud } from './MapHud';

// ============================================================================
// Building Layout Configuration
// ============================================================================
// Die Gebäude stehen in einem Feld fester Proportion (.map-field in index.css), das per
// Containerabfrage in die freie Fläche zwischen Kopfleiste und Zielleiste passt:
//   tall  hochkant 4:5 (Telefon), vier Tiefenbänder
//   wide  quer 16:9 (Desktop, Tablet quer), drei Bänder
// Werte in Prozent des Feldes:
//   x, y  Mittelpunkt des Gebäudes
//   w, h  Breite und Höhe des Bildes
//   z     Zeichenreihenfolge (Maler-Algorithmus: weiter vorn = höher)
//   a     Ausrichtung des Schilds: Mitte, oder bündig mit der linken/rechten Gebäudekante,
//         damit es am Feldrand nicht übersteht
//
// Seitenverhältnis-Regeln (w → h):
//   tall 4:5   quadratische Bilder h = w × 0,8    hochkant 2:3 (Celestial) h = w × 1,2
//   wide 16:9  quadratische Bilder h = w × 1,778  hochkant 2:3            h = w × 2,667
//
// Innerhalb eines Bandes überlappen sich die Gebäude nicht; die Schilder eines Bandes liegen
// zwischen den Gebäuden des nächsten. `overlaps` in tools/audit/shots.mjs prüft, dass sich keine
// zwei Schilder berühren (alle Kartenzustände, 320/390/1440 px).
// ============================================================================

type Anchor = 'c' | 'l' | 'r';

interface Spot {
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  a?: Anchor;
  /** Abstand des Schilds zur Unterkante des Bildes in Prozent des Feldes (Standard LABEL_LIFT). */
  lift?: number;
}

const BUILDING_LAYOUT: Record<MapBuildingId, { tall: Spot; wide: Spot }> = {
  // === Band A: am weitesten entfernt ===
  casino_sapphire:    { tall: { x: 22, y: 13, w: 25, h: 20, z: 10 },              wide: { x: 14, y: 21, w: 13, h: 23.1, z: 10 } },
  casino_royal:       { tall: { x: 76, y: 13, w: 26, h: 20.8, z: 12 },            wide: { x: 62, y: 21, w: 13.5, h: 24, z: 12 } },

  // === Band B ===
  // Hochkant steht der Drache zwischen A und B: auf 320 px passen drei Schilder nicht
  // nebeneinander, so liegt sein Schild über denen von Worker HQ und Celestial Deck. Es sitzt
  // höher als sonst (lift), damit der Sperrgrund mit senkrechtem Abstand über beiden endet und
  // nicht von der Textbreite abhängt (Schriftmaße weichen zwischen Windows und Linux ab).
  casino_dragon:      { tall: { x: 49, y: 30, w: 30, h: 24, z: 18, lift: 5.5 },              wide: { x: 37, y: 19, w: 15, h: 26.7, z: 11 } },
  facility_worker_hq: { tall: { x: 15, y: 41, w: 22, h: 17.6, z: 20, a: 'l' },    wide: { x: 25, y: 52, w: 12.5, h: 22.2, z: 20 } },
  casino_celestial:   { tall: { x: 85, y: 43, w: 18, h: 21.6, z: 24, a: 'r' },    wide: { x: 85, y: 21, w: 10, h: 26.7, z: 13 } },

  // === Band C ===
  casino_emerald:     { tall: { x: 28, y: 59, w: 24, h: 19.2, z: 30 },            wide: { x: 50, y: 52, w: 13, h: 23.1, z: 22 } },
  facility_event:     { tall: { x: 66, y: 59, w: 26, h: 20.8, z: 32 },            wide: { x: 75, y: 52, w: 14, h: 24.9, z: 24 } },

  // === Band D: am nächsten am Betrachter ===
  // Die Boutique steht etwas zurück, damit ihr Schild über denen der Nachbarn liegt.
  casino_classic:     { tall: { x: 19, y: 78, w: 27, h: 21.6, z: 40, a: 'l' },    wide: { x: 13, y: 81, w: 14, h: 24.9, z: 40 } },
  facility_boutique:  { tall: { x: 50, y: 73, w: 21, h: 16.8, z: 38 },            wide: { x: 48, y: 81, w: 11.5, h: 20.4, z: 42 } },
  facility_vip:       { tall: { x: 81, y: 78, w: 25, h: 20, z: 44, a: 'r' },      wide: { x: 85, y: 81, w: 13.5, h: 24, z: 44 } },
};

/** Das Schild beginnt knapp über der Unterkante des Bildes, auf der Sockelplatte. */
const LABEL_LIFT = 1.5;

const ANCHOR = {
  c: { translate: '-50%', align: 'center', dx: () => 0 },
  l: { translate: '0%', align: 'flex-start', dx: (w: number) => -w / 2 },
  r: { translate: '-100%', align: 'flex-end', dx: (w: number) => w / 2 },
} as const;

/** Positionen beider Layouts als CSS-Variablen; welche gilt, entscheidet index.css. */
function spotVars(layout: { tall: Spot; wide: Spot }) {
  const vars: Record<string, string | number> = {};
  for (const [prefix, spot] of [['t', layout.tall], ['w', layout.wide]] as const) {
    const anchor = ANCHOR[spot.a ?? 'c'];
    vars[`--${prefix}x`] = `${spot.x}%`;
    vars[`--${prefix}y`] = `${spot.y}%`;
    vars[`--${prefix}w`] = `${spot.w}%`;
    vars[`--${prefix}h`] = `${spot.h}%`;
    vars[`--${prefix}z`] = spot.z;
    vars[`--${prefix}lx`] = `${spot.x + anchor.dx(spot.w)}%`;
    vars[`--${prefix}ly`] = `${spot.y + spot.h / 2 - (spot.lift ?? LABEL_LIFT)}%`;
    vars[`--${prefix}la`] = anchor.translate;
    vars[`--${prefix}ai`] = anchor.align;
  }
  return vars as CSSProperties;
}

const SPOT_VARS = Object.fromEntries(
  Object.entries(BUILDING_LAYOUT).map(([id, layout]) => [id, spotVars(layout)]),
) as Record<MapBuildingId, CSSProperties>;

// Tiefere Gebäude zuerst (Maler-Algorithmus). Die DOM-Reihenfolge folgt dem Hochkant-Layout, die
// Überdeckung im breiten Layout regelt --wz.
const SORTED_BUILDINGS = [...MAP_BUILDINGS].sort(
  (a, b) => BUILDING_LAYOUT[a.id].tall.z - BUILDING_LAYOUT[b.id].tall.z,
);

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
// nimmt die Bodenebene fast das ganze Bild ein; läge er in der Mitte, würde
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
    `repeating-linear-gradient(${ISO_ANGLE_DEG}deg, transparent 0 ${ISO_CELL_PX - 1}px, var(--map-iso-line-a) ${ISO_CELL_PX - 1}px ${ISO_CELL_PX}px)`,
    `repeating-linear-gradient(-${ISO_ANGLE_DEG}deg, transparent 0 ${ISO_CELL_PX - 1}px, var(--map-iso-line-b) ${ISO_CELL_PX - 1}px ${ISO_CELL_PX}px)`,
  ].join(','),
  // Zum Horizont hin ausblenden, damit das Raster Tiefe suggeriert
  maskImage: 'var(--mask-map-ground)',
  WebkitMaskImage: 'var(--mask-map-ground)',
} as const;

// ============================================================================
// Component
// ============================================================================

interface BuildingView {
  building: MapBuilding;
  lock: BuildingLock | null;
  active: boolean;
  badge: BuildingBadge | null;
}

/** Die Ansicht wird je Render neu gebaut; gleich ist sie, wenn alles Sichtbare gleich ist. */
function sameView(a: BuildingView, b: BuildingView) {
  return (
    a.building === b.building &&
    a.active === b.active &&
    a.lock?.short === b.lock?.short &&
    a.lock?.description === b.lock?.description &&
    a.badge?.text === b.badge?.text
  );
}

export function CasinoCityMapScreen() {
  const { gameState, setGameState, currentCPS } = useGame();
  const { navigateTo } = useNavigation();

  // Je Gebäude nur das, was es zeigt. Die Gebäude selbst sind memoisiert und rendern beim
  // Einkommens-Tick (1 Hz) nicht neu, solange sich ihr Zustand nicht ändert.
  const views: BuildingView[] = SORTED_BUILDINGS.map((building) => {
    const lock = getBuildingLock(building, gameState);
    return {
      building,
      lock,
      active:
        building.type === 'casino' &&
        typeof building.slotMachineIndex === 'number' &&
        gameState.currentSlotMachine === building.slotMachineIndex,
      badge: lock ? null : getBuildingBadge(building.id, gameState),
    };
  });

  const handleSelect = useCallback(
    (building: MapBuilding, lock: BuildingLock | null) => {
      if (lock) {
        // Tipp auf ein gesperrtes Gebäude erklärt die Bedingung (Schritt 19).
        toast.info(`${building.name} ist noch gesperrt`, { id: 'locked-building', description: lock.description });
        return;
      }

      // Casino → Automat wählen und hin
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

      // Einrichtung → Ziel-Screen
      const destination = FACILITY_DESTINATIONS[building.id];
      if (destination) navigateTo(destination);
    },
    [navigateTo, setGameState],
  );

  return (
    <div className="relative h-full overflow-hidden">
      <h1 className="sr-only">Stadtkarte</h1>
      <MapBackdrop />

      <div className="relative flex h-full flex-col">
        <div className="map-field-box flex min-h-0 flex-1 items-end justify-center px-1 pt-2">
          <m.div
            className="map-field"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            {/*
              === Gebäude ===
              Die Assets haben echtes Alpha (buildings/cutout/), deshalb braucht es hier weder
              mix-blend-mode noch Kontrast-Tricks.
            */}
            <div className="absolute inset-0">
              {views.map((view, index) => (
                <MapBuildingButton
                  key={view.building.id}
                  view={view}
                  index={index}
                  earning={view.building.id === 'facility_worker_hq' && currentCPS > 0}
                  onSelect={handleSelect}
                />
              ))}
            </div>

            {/*
              === Overlay-Ebene ===
              Name, Sperrgrund und Hinweise liegen über jedem Gebäude in einer eigenen Ebene. Im
              Button des Gebäudes malten die höheren z-Indizes der Nachbarn darüber ("WORKER HQ",
              "GOLDEN DRAGON" waren abgeschnitten). Je Gebäude ein Stapel: Schild, darunter
              Sperrgrund oder Hinweis (Mockup A).
            */}
            <div className="absolute inset-0 pointer-events-none z-[60]">
              {views.map((view) => (
                <MapMarker key={view.building.id} view={view} />
              ))}
            </div>
          </m.div>
        </div>

        <MapHud />
      </div>
    </div>
  );
}

// ============================================================================
// Gebäude und Schilder
// ============================================================================

interface MapBuildingButtonProps {
  view: BuildingView;
  index: number;
  earning: boolean;
  onSelect: (building: MapBuilding, lock: BuildingLock | null) => void;
}

const MapBuildingButton = memo(function MapBuildingButton({ view, index, earning, onSelect }: MapBuildingButtonProps) {
  const { building, lock, active } = view;
  const locked = Boolean(lock);
  const z = BUILDING_LAYOUT[building.id].tall.z;
  // Tiefenstaffelung: hintere Bänder etwas dunkler
  const depthBrightness = z <= 12 ? 'brightness-[0.82]' : z <= 20 ? 'brightness-[0.88]' : '';

  return (
    /* Positionierung: schlichtes div, keine Animation (Motion überschriebe das translate) */
    <div className="map-spot" style={{ ...SPOT_VARS[building.id], transform: 'translate(-50%, -50%)' }}>
      {/* Animation: Motion steuert nur hier */}
      <m.button
        type="button"
        onClick={() => onSelect(building, lock)}
        className={`w-full h-full group ${locked ? 'cursor-not-allowed' : 'cursor-pointer'}`}
        initial={{ opacity: 0, y: 14, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, delay: 0.15 + index * 0.06, ease: 'easeOut' }}
        whileTap={locked ? undefined : { scale: 0.93 }}
        whileHover={locked ? undefined : { scale: 1.06, y: -3 }}
        aria-label={lock ? `${building.name} (${lock.short})` : building.name}
        aria-disabled={locked}
        title={lock?.short ?? building.description}
      >
        {/*
          Lichtschein auf dem Boden: bindet die Sockelplatte an die Fläche, wirkt wie Neonlicht
          auf nassem Asphalt.
        */}
        <div
          className="absolute left-1/2 -translate-x-1/2 pointer-events-none"
          style={{
            bottom: '-14%',
            width: '120%',
            height: '34%',
            background: locked
              ? 'var(--gradient-building-glow-locked)'
              : active
                ? 'var(--gradient-building-glow-active)'
                : 'var(--gradient-building-glow)',
          }}
        />

        <AssetImage
          src={building.assetName}
          alt=""
          className={`relative w-full h-full object-contain transition-all duration-300 ${
            locked
              ? 'brightness-[0.45] saturate-[0.2]'
              : `drop-shadow-building ${depthBrightness} group-hover:brightness-110 group-hover:drop-shadow-building-hover`
          }`}
          draggable={false}
          loading="eager"
        />
      </m.button>

      {/* Münzen steigen auf, solange das Personal verdient */}
      {earning && <span aria-hidden className="map-coin absolute pointer-events-none" style={{ left: '66%', top: '45%' }} />}
    </div>
  );
}, (prev, next) =>
  sameView(prev.view, next.view) &&
  prev.index === next.index &&
  prev.earning === next.earning &&
  prev.onSelect === next.onSelect);

const BADGE_TONE = {
  cyan: 'bg-diamond-300 text-plum',
  gold: 'bg-gold-300 text-plum',
} as const;

const MapMarker = memo(function MapMarker({ view }: { view: BuildingView }) {
  const { building, lock, active, badge } = view;

  return (
    <div className="map-mark" style={SPOT_VARS[building.id]}>
      <span
        className={cn(
          'flex items-center gap-1 whitespace-nowrap rounded-md border bg-night-map/85 px-2 py-0.5 text-xs font-bold leading-4 shadow-lg',
          lock
            ? 'border-snow/10 text-snow/80'
            : active
              ? 'border-gold-300/80 text-gold-300 drop-shadow-glow-label'
              : 'border-snow/15 text-snow',
        )}
      >
        {lock && <Lock weight="fill" aria-hidden className="h-3.5 w-3.5 shrink-0 text-gold-300" />}
        {building.name}
      </span>
      {lock ? (
        <span className="whitespace-nowrap px-1 text-xs font-bold leading-4 text-gold-300 drop-shadow-label">{lock.short}</span>
      ) : (
        badge && (
          <span
            className={cn(
              'whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold leading-4 shadow-lg',
              BADGE_TONE[badge.tone],
              badge.pulse && 'map-pulse-once',
            )}
          >
            {badge.text}
          </span>
        )
      )}
    </div>
  );
}, (prev, next) => sameView(prev.view, next.view));

// ============================================================================
// Bühne
// ============================================================================

/** Himmel, Sterne, Skyline, Horizont und Boden über die ganze Fläche; rendert nie neu. */
const MapBackdrop = memo(function MapBackdrop() {
  return (
    <div className="absolute inset-0 pointer-events-none" aria-hidden>
      {/* === Dunkler Stadthimmel === */}
      <div className="absolute inset-0" style={{ background: 'var(--gradient-map-sky)' }} />

      {/* === Sterne === */}
      <div className="absolute inset-0 overflow-hidden">
        {STARS.map((star) => (
          <div
            key={star.id}
            className="absolute rounded-full bg-snow/40 animate-pulse"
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
        Eine dunklere Silhouette am Horizont gibt der Szene Tiefe und einen Bezugspunkt.
      */}
      <svg
        className="absolute left-0 right-0 w-full"
        style={{ top: `${HORIZON_Y - 9}%`, height: '11%' }}
        viewBox="0 0 100 20"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="skylineFar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--color-skyline-far-top)' }} stopOpacity="0.55" />
            <stop offset="100%" style={{ stopColor: 'var(--color-skyline-far-bottom)' }} stopOpacity="0.9" />
          </linearGradient>
        </defs>
        <path d={SKYLINE_PATH} fill="url(#skylineFar)" />
      </svg>

      {/* === Horizontglühen: die Stadt leuchtet von unten in den Himmel === */}
      <div
        className="absolute inset-x-0"
        style={{ top: `${HORIZON_Y - 10}%`, height: '26%', background: 'var(--gradient-map-horizon-glow)' }}
      />

      {/*
        === Bodenebene mit isometrischem Straßenraster ===
        Die Gebäude haben eigene Sockelplatten; das Raster darunter lässt sie auf etwas stehen.
        Zum Horizont hin verblassen die Linien.
      */}
      <div className="absolute inset-x-0 bottom-0 overflow-hidden" style={{ top: `${HORIZON_Y}%` }}>
        <div className="absolute inset-0" style={{ background: 'var(--gradient-map-ground)' }} />
        <div className="absolute inset-0" style={GROUND_GRID_STYLE} />
        {/* Nasser Asphalt: eine Aufhellung hinter der vordersten Reihe */}
        <div className="absolute inset-x-0 bottom-0 h-2/3" style={{ background: 'var(--gradient-map-asphalt)' }} />
      </div>

      {/* === Vignette, damit die Ränder nicht ausfransen === */}
      <div className="absolute inset-0" style={{ background: 'var(--gradient-map-vignette)' }} />
    </div>
  );
});

// ============================================================================
// Helpers
// ============================================================================

const FACILITY_DESTINATIONS: Partial<Record<MapBuildingId, GameScreen>> = {
  facility_worker_hq: 'WORKERS_HQ',
  facility_boutique: 'AVATAR_WARDROBE',
  facility_vip: 'PRESTIGE_LOUNGE',
  facility_event: 'DAILY_CHALLENGES',
};

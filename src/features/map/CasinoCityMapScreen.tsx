import { memo, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Lock } from '@phosphor-icons/react';

import { CITY_SPOTS } from '@/constants/city.constants';
import { MAP_BUILDINGS } from '@/constants/map.constants';
import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { getBuildingBadge, getBuildingLock, type BuildingBadge, type BuildingLock } from '@/lib/map-status';
import { cn } from '@/lib/utils';
import type { MapBuilding, MapBuildingId } from '@/types/map.types';
import type { GameScreen } from '@/types/navigation.types';
import { BuildingSheet } from './BuildingSheet';
import { CityArt, CityBackdrop } from './CityStage';
import { MapHud } from './MapHud';

const FACILITY_DESTINATIONS: Partial<Record<MapBuildingId, GameScreen>> = {
  facility_worker_hq: 'WORKERS_HQ',
  facility_boutique: 'AVATAR_WARDROBE',
  facility_vip: 'PRESTIGE_LOUNGE',
  facility_event: 'DAILY_CHALLENGES',
};

/** Hinten stehende Häuser zuerst, damit vordere über ihnen antippbar sind. */
const ORDER = Object.keys(CITY_SPOTS) as MapBuildingId[];
const BUILDINGS = [...MAP_BUILDINGS].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

/**
 * Die Stadt als Startseite: ein Gemälde, in dem jedes Haus antippbar ist. Antippen öffnet die
 * Infokarte, deren Knopf führt hinein. Positionen: city.constants.ts, Aussehen: `.city-*` in
 * index.css.
 */
export function CasinoCityMapScreen() {
  const { gameState, setGameState, currentCPS } = useGame();
  const { navigateTo } = useNavigation();
  const [selected, setSelected] = useState<MapBuildingId | null>(null);
  const stage = useRef<HTMLDivElement>(null);

  // Auf niedrigen Bildschirmen beginnt der Blick unten bei der Classic Lounge.
  useLayoutEffect(() => {
    const scroller = stage.current?.parentElement;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }, []);

  const locks = new Map(BUILDINGS.map((building) => [building.id, getBuildingLock(building, gameState)]));
  const locked = BUILDINGS.filter((building) => locks.get(building.id)).map((building) => building.id);
  const current = BUILDINGS.find((building) => building.id === selected);

  const enter = useCallback(
    (building: MapBuilding) => {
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
      const destination = FACILITY_DESTINATIONS[building.id];
      if (destination) navigateTo(destination);
    },
    [navigateTo, setGameState],
  );

  const close = () => {
    // Fokus zurück auf das Haus, von dem man kam.
    stage.current?.querySelector<HTMLButtonElement>(`[data-building="${selected}"]`)?.focus({ preventScroll: true });
    setSelected(null);
  };

  return (
    <div className="city">
      <h1 className="sr-only">Deine Stadt</h1>
      <CityBackdrop />

      <div className="city-scroll">
        <div ref={stage} className="city-stage">
          <CityArt locked={locked} />
          {currentCPS > 0 && <span aria-hidden className="city-coin" />}
          {BUILDINGS.map((building) => {
            const lock = locks.get(building.id) ?? null;
            return (
              <CityBuilding
                key={building.id}
                building={building}
                lock={lock}
                badge={lock ? null : getBuildingBadge(building.id, gameState)}
                selected={selected === building.id}
                onSelect={setSelected}
              />
            );
          })}
        </div>
      </div>

      <div className="city-dock">
        {current ? (
          <BuildingSheet
            key={current.id}
            building={current}
            onEnter={enter}
            onLounge={() => navigateTo('PRESTIGE_LOUNGE')}
            onClose={close}
          />
        ) : (
          <MapHud />
        )}
      </div>
    </div>
  );
}

interface CityBuildingProps {
  building: MapBuilding;
  lock: BuildingLock | null;
  badge: BuildingBadge | null;
  selected: boolean;
  onSelect: (id: MapBuildingId) => void;
}

/** Antippbare Fläche über dem Haus im Gemälde, dazu Schild und Hinweis. */
const CityBuilding = memo(
  function CityBuilding({ building, lock, badge, selected, onSelect }: CityBuildingProps) {
    const { area, sign } = CITY_SPOTS[building.id];
    const [x, y, w, h] = area;
    return (
      <>
        <button
          type="button"
          data-building={building.id}
          onClick={() => onSelect(building.id)}
          aria-label={lock ? `${building.name} (${lock.short})` : building.name}
          aria-pressed={selected}
          className="city-area"
          style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}
        />
        <div className="map-mark city-mark" style={{ left: `${sign[0]}%`, top: `${sign[1]}%` }}>
          <span
            className={cn('city-sign', lock ? 'city-sign-locked' : building.type === 'casino' && 'city-sign-open', selected && 'city-sign-selected')}
            onClick={() => onSelect(building.id)}
          >
            {lock && <Lock weight="fill" aria-hidden className="h-3 w-3 shrink-0" />}
            {building.name}
          </span>
          {badge && (
            <span className={cn('city-badge', badge.tone === 'gold' ? 'bg-gold-400' : 'bg-accent', badge.pulse && 'map-pulse-once')}>
              {badge.text}
            </span>
          )}
        </div>
      </>
    );
  },
  (prev, next) =>
    prev.building === next.building &&
    prev.lock?.short === next.lock?.short &&
    prev.badge?.text === next.badge?.text &&
    prev.selected === next.selected &&
    prev.onSelect === next.onSelect,
);

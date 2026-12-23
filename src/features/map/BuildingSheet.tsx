import { useEffect, useRef } from 'react';
import { X } from '@phosphor-icons/react';

import { GameButton } from '@/components/game/GameButton';
import { CITY_IMAGE, CITY_RATIO, CITY_SPOTS } from '@/constants/city.constants';
import { SLOT_MACHINE_CONFIGS } from '@/constants/slot.constants';
import { useGame } from '@/contexts/GameContext';
import { getBuildingLock } from '@/lib/map-status';
import { formatHudNumber, getAssetPath } from '@/lib/utils';
import type { GameState } from '@/types/game.types';
import type { MapBuilding } from '@/types/map.types';

interface BuildingSheetProps {
  building: MapBuilding;
  onEnter: (building: MapBuilding) => void;
  onLounge: () => void;
  onClose: () => void;
}

const REELS = ['', '', '', 'Drei', 'Vier', 'Fünf'];

/** Ein Satz dazu, was einen im Haus erwartet. */
function describe(building: MapBuilding, state: GameState, currentCPS: number): string {
  const machine = building.slotMachineIndex === undefined ? undefined : SLOT_MACHINE_CONFIGS[building.slotMachineIndex];
  if (machine) return `${REELS[machine.reels] ?? machine.reels} Walzen, Einsatz ab ${(machine.betOptions?.[0] ?? 10).toLocaleString('de-DE')}.`;
  if (building.id === 'facility_worker_hq') {
    return currentCPS > 0
      ? `Dein Team verdient ${formatHudNumber(currentCPS)} Coins pro Sekunde.`
      : 'Stell jemanden ein, der auch ohne dich verdient.';
  }
  if (building.id === 'facility_event') {
    if (state.dailyChallengeClaimed) return 'Tagesaufgabe erledigt. Morgen gibt es eine neue.';
    if (state.dailyChallengeCompleted) return 'Tagesaufgabe geschafft. Deine Belohnung liegt bereit.';
  }
  return building.description;
}

const ENTER_LABEL: Partial<Record<MapBuilding['id'], string>> = {
  facility_worker_hq: 'Personal ansehen',
  facility_event: 'Tagesaufgabe ansehen',
  facility_boutique: 'Avatar aussuchen',
};

/** Infokarte zum angetippten Haus: Ausschnitt aus der Stadt, Beschreibung, ein Knopf. */
export function BuildingSheet({ building, onEnter, onLounge, onClose }: BuildingSheetProps) {
  const { gameState, currentCPS } = useGame();
  const action = useRef<HTMLButtonElement>(null);
  const lock = getBuildingLock(building, gameState);
  const [x, y, w] = CITY_SPOTS[building.id].crop;

  // Fokus auf den Knopf: Tastatur und Screenreader machen dort weiter, Escape schließt.
  useEffect(() => {
    action.current?.focus({ preventScroll: true });
  }, [building.id]);

  const need = building.requiredPrestige ?? 0;
  const missing = Math.max(0, need - gameState.prestigePoints);

  return (
    <section
      aria-label={building.name}
      className="city-card city-sheet"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
      }}
    >
      <span aria-hidden className="city-crop">
        <img
          src={getAssetPath(CITY_IMAGE)}
          alt=""
          draggable={false}
          className={lock ? 'city-crop-locked' : undefined}
          style={{
            width: `${10_000 / w}%`,
            left: `${(-x / w) * 100}%`,
            // Der Ausschnitt ist quadratisch: Höhen des Bildes in Breiten umrechnen.
            top: `${((-y / w) * 100) / CITY_RATIO}%`,
          }}
        />
      </span>
      <div className="min-w-0 pr-9">
        <h2 className="text-[26px] leading-none">{building.name}</h2>
        <p className="mt-1.5 text-sm leading-snug text-muted-foreground">
          {lock ? lock.description : describe(building, gameState, currentCPS)}
        </p>
      </div>
      <button type="button" onClick={onClose} aria-label="Schließen" className="city-sheet-close">
        <X size={18} weight="bold" aria-hidden="true" />
      </button>

      <div className="col-span-2 mt-1">
        {lock ? (
          <>
            {need > 0 && (
              <div className="mb-2 flex items-center gap-3">
                <span aria-hidden className="city-progress">
                  <span style={{ width: `${Math.min(100, (gameState.prestigePoints / need) * 100)}%` }} />
                </span>
                <span className="text-sm font-semibold">
                  Noch {missing} {missing === 1 ? 'Punkt' : 'Punkte'}
                </span>
              </div>
            )}
            <GameButton ref={action} variant="violet" size="lg" className="w-full" onClick={onLounge}>
              Prestige sammeln
            </GameButton>
          </>
        ) : (
          <GameButton ref={action} size="lg" className="w-full text-xl" onClick={() => onEnter(building)}>
            {building.type === 'casino' ? 'Spielen' : (ENTER_LABEL[building.id] ?? 'Betreten')}
          </GameButton>
        )}
      </div>
    </section>
  );
}

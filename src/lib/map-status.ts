/**
 * Zustand der Gebäude auf der Stadtkarte: gesperrt, aktiv, Hinweis-Abzeichen. Rein, damit Karte
 * und Leiste unten (Punkt an "Personal") dieselbe Regel benutzen und sie testbar bleibt.
 */
import { WORKER_CONFIGS, getWorkerUpgradeCost } from '@/constants/workers.constants';
import { canUnlockWorker } from '@/hooks/game/useGameLoop';
import { canPrestige } from '@/lib/prestige';
import type { GameState } from '@/types/game.types';
import type { MapBuilding, MapBuildingId } from '@/types/map.types';

/** Kann gerade irgendeine Kraft eingestellt oder ausgebaut werden? */
export function hasAffordableWorker(state: GameState): boolean {
  return Object.keys(WORKER_CONFIGS).some((workerId) => {
    const level = state.workers[workerId] ?? 0;
    if (level === 0 && !canUnlockWorker(workerId, state.workers, state.prestigePoints)) return false;
    return state.coins >= getWorkerUpgradeCost(workerId, level);
  });
}

export interface BuildingLock {
  /** Sichtbar unter dem Namen, z. B. "ab 15 Prestige". */
  short: string;
  /** Meldung beim Antippen. */
  description: string;
}

/** Sperrgrund eines Gebäudes oder `null`, wenn es offen ist. */
export function getBuildingLock(building: MapBuilding, state: GameState): BuildingLock | null {
  const prestige = building.requiredPrestige ?? 0;
  if (prestige > 0 && state.prestigePoints < prestige) {
    return {
      short: `ab ${prestige} Prestige`,
      description: `Öffnet ab ${prestige} Prestige-Punkten, du hast ${state.prestigePoints}. Prestige gibt es in der VIP Lounge.`,
    };
  }
  const level = building.requiredLevel ?? 0;
  if (level > 0 && state.level < level) {
    return {
      short: `ab Level ${level}`,
      description: `Öffnet ab Level ${level}, du bist Level ${state.level}.`,
    };
  }
  return null;
}

export type BuildingBadge = { text: string; tone: 'cyan' | 'gold'; pulse?: boolean };

/** Hinweis unter einem offenen Gebäude, wenn dort gerade etwas zu tun ist. */
export function getBuildingBadge(id: MapBuildingId, state: GameState): BuildingBadge | null {
  if (id === 'facility_worker_hq') {
    return hasAffordableWorker(state) ? { text: 'Ausbau möglich', tone: 'cyan' } : null;
  }
  if (id === 'facility_event' && state.dailyChallengeCompleted && !state.dailyChallengeClaimed) {
    return { text: 'Belohnung', tone: 'gold' };
  }
  if (id === 'facility_vip' && canPrestige(state)) return { text: 'Prestige bereit', tone: 'gold', pulse: true };
  return null;
}

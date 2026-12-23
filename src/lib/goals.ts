/**
 * Die Casino-Chronik: immer genau ein nächstes Ziel, damit man nie ratlos vor
 * der Karte steht. Rein, damit die Kette in scripts/verify-logic.ts prüfbar ist.
 */
import { GAME_CONFIG } from '@/constants/game.constants';
import { MAP_BUILDINGS } from '@/constants/map.constants';
import type { GameState } from '@/types/game.types';
import type { GameScreen } from '@/types/navigation.types';

export interface Goal {
  id: string;
  title: string;
  hint: string;
  screen: GameScreen;
  /** Automat, der vor dem Wechsel ausgewählt wird. */
  slotMachineIndex?: number;
  target: number;
  current: (state: GameState) => number;
}

const worker = (state: GameState, id: string) => state.workers?.[id] ?? 0;
/** Nach dem ersten Prestige gelten die Lehrschritte als erledigt, auch wenn der Lauf neu ist. */
const veteran = (state: GameState, value: number, target: number) =>
  (state.prestigeLevel ?? 0) > 0 ? target : value;

const casinoGoals: Goal[] = MAP_BUILDINGS.filter(b => b.type === 'casino' && (b.requiredPrestige ?? 0) > 0)
  .sort((a, b) => (a.requiredPrestige ?? 0) - (b.requiredPrestige ?? 0))
  .map(building => ({
    id: `open-${building.id}`,
    title: `${building.name} eröffnen`,
    hint: `Sammle ${building.requiredPrestige} Prestigepunkte in der VIP Lounge.`,
    screen: 'PRESTIGE_LOUNGE' as const,
    target: building.requiredPrestige ?? 0,
    current: (state: GameState) => state.prestigePoints ?? 0,
  }));

export const GOALS: Goal[] = [
  {
    id: 'first-spin',
    title: 'Dreh deine erste Runde',
    hint: 'Die Classic Lounge hat geöffnet.',
    screen: 'SLOT_MACHINE',
    slotMachineIndex: 0,
    target: 1,
    current: state => state.lifetimeSpins ?? 0,
  },
  {
    id: 'first-worker',
    title: 'Stell deine erste Kraft ein',
    hint: 'Personal verdient Coins, auch während du weg bist.',
    screen: 'WORKERS_HQ',
    target: 1,
    current: state => veteran(state, worker(state, 'cashier'), 1),
  },
  {
    id: 'first-upgrade',
    title: 'Kauf ein Upgrade',
    hint: 'Im Labor wird dein Casino besser.',
    screen: 'UPGRADES_LAB',
    target: 1,
    current: state => veteran(state, state.totalUpgrades ?? 0, 1),
  },
  {
    id: 'cashier-5',
    title: 'Bring die Kasse auf Stufe 5',
    hint: 'Damit kannst du den Floor Host einstellen.',
    screen: 'WORKERS_HQ',
    target: 5,
    current: state => veteran(state, worker(state, 'cashier'), 5),
  },
  {
    id: 'first-prestige',
    title: 'Verdiene genug für dein erstes Prestige',
    hint: 'Ein Neuanfang mit dauerhaftem Bonus.',
    screen: 'PRESTIGE_LOUNGE',
    target: GAME_CONFIG.PRESTIGE_EARNINGS_REQUIREMENT,
    current: state => veteran(state, state.totalEarnings ?? 0, GAME_CONFIG.PRESTIGE_EARNINGS_REQUIREMENT),
  },
  ...casinoGoals,
];

export interface GoalStatus {
  goal: Goal;
  current: number;
  /** 0 bis 1 */
  progress: number;
  /** 1-basierte Nummer in der Chronik */
  step: number;
}

/** Erstes offenes Ziel, oder null, wenn alle erreicht sind. */
export function getNextGoal(state: GameState): GoalStatus | null {
  const index = GOALS.findIndex(goal => goal.current(state) < goal.target);
  if (index < 0) return null;
  const goal = GOALS[index];
  if (!goal) return null;
  const current = Math.max(0, goal.current(state));
  return { goal, current, progress: Math.min(1, current / goal.target), step: index + 1 };
}

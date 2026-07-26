import { useEffect, useRef, useCallback } from 'react';
import { WORKER_CONFIGS } from '@/constants/workers.constants';
import { calculatePrestigeMultiplier } from '@/lib/prestige';
import {
  getIdleFlatBonus,
  getWorkerEfficiencyMultiplier,
  getOfflineCapHours,
  getOfflineRate,
} from '@/lib/upgrades';
import type { GameState } from '@/types/game.types';

const TICK_INTERVAL_MS = 1000; // 1 second

// Calculate total CPS from all workers (before upgrades and prestige)
export function calculateTotalCPS(workers: GameState['workers']): number {
  let totalCPS = 0;
  for (const [workerId, level] of Object.entries(workers ?? {})) {
    if (level > 0) {
      const config = WORKER_CONFIGS[workerId];
      if (config) {
        totalCPS += config.baseIncome + config.incomePerLevel * (level - 1);
      }
    }
  }
  return totalCPS;
}

/**
 * Basis-CPS: Worker inklusive Effizienz-Upgrade plus der flache Idle-Bonus.
 * Prestige ist hier noch NICHT eingerechnet.
 */
export function calculateBaseCPS(state: GameState): number {
  return calculateTotalCPS(state.workers) * getWorkerEfficiencyMultiplier(state) + getIdleFlatBonus(state);
}

/**
 * Der eine Prestige-Multiplikator des Spiels.
 *
 * Früher gab es hier `1 + prestigeLevel * 0.1`, während die UI
 * `calculatePrestigeMultiplier(prestigePoints)` anzeigte — die angezeigte Zahl
 * hatte also nichts mit dem tatsächlichen Einkommen zu tun. Beide benutzen
 * jetzt dieselbe Funktion aus lib/prestige.
 */
export function applyPrestigeMultiplier(baseCPS: number, prestigePoints: number): number {
  return baseCPS * calculatePrestigeMultiplier(prestigePoints);
}

/** Effektive CPS inklusive aller Upgrades und des Prestige-Bonus. */
export function calculateCurrentCPS(state: GameState): number {
  return applyPrestigeMultiplier(calculateBaseCPS(state), state.prestigePoints ?? 0);
}

/**
 * Offline verdiente Coins.
 * Deckel und Satz kommen aus dem "Night Shift"-Upgrade.
 */
export function calculateOfflineEarnings(state: GameState, lastSeenAt: number): number {
  if (!lastSeenAt) return 0;

  const elapsedSeconds = Math.max(0, (Date.now() - lastSeenAt) / 1000);
  const cappedSeconds = Math.min(elapsedSeconds, getOfflineCapHours(state) * 3600);
  return Math.floor(calculateCurrentCPS(state) * cappedSeconds * getOfflineRate(state));
}

// Check if a worker can be unlocked
export function canUnlockWorker(
  workerId: string,
  workers: GameState['workers'],
  prestigePoints: number
): boolean {
  const config = WORKER_CONFIGS[workerId];
  if (!config) return false;

  const requirement = config.unlockRequirement;
  if (!requirement) return true; // No requirement = always unlocked

  if (requirement.type === 'worker') {
    const requiredWorkerLevel = workers?.[requirement.workerId] || 0;
    return requiredWorkerLevel >= requirement.level;
  }

  if (requirement.type === 'prestige') {
    return prestigePoints >= requirement.prestigePoints;
  }

  return false;
}

// The game loop hook
export function useGameLoop(
  gameState: GameState,
  addCoins: (amount: number) => void,
  isActive: boolean = true
) {
  const lastTickRef = useRef<number>(0);
  /**
   * Nachkommastellen aus dem letzten Tick. Ohne diesen Übertrag verfällt bei
   * jedem Tick der Rest von `Math.floor` — bei 1,5 CPS wären das dauerhaft 33 %
   * des Einkommens, bei unter 1 CPS sogar alles.
   */
  const carryRef = useRef<number>(0);

  const currentCPS = calculateCurrentCPS(gameState);
  const cpsRef = useRef(currentCPS);

  // Der Tick liest die CPS über eine Ref, damit das Intervall beim Anheuern
  // eines Workers nicht neu aufgesetzt wird.
  useEffect(() => {
    cpsRef.current = currentCPS;
  }, [currentCPS]);

  const tick = useCallback(() => {
    const now = Date.now();
    const elapsedSeconds = (now - lastTickRef.current) / 1000;
    lastTickRef.current = now;

    const cps = cpsRef.current;
    if (cps <= 0 || elapsedSeconds <= 0) {
      carryRef.current = 0;
      return;
    }

    const gross = cps * elapsedSeconds + carryRef.current;
    const earned = Math.floor(gross);
    carryRef.current = gross - earned;

    if (earned > 0) addCoins(earned);
  }, [addCoins]);

  useEffect(() => {
    if (!isActive) return;

    lastTickRef.current = Date.now();
    const interval = setInterval(tick, TICK_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [tick, isActive]);

  // Return current CPS values for display
  const baseCPS = calculateBaseCPS(gameState);
  const prestigeMultiplier = calculatePrestigeMultiplier(gameState.prestigePoints ?? 0);

  return { baseCPS, currentCPS, prestigeMultiplier };
}

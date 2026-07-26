/**
 * Upgrade System
 * Kosten, Kaufbarkeit und abgeleitete Effekte.
 *
 * Siehe die Ökonomie-Invariante in upgrades.constants.ts: hier gibt es bewusst
 * keinen Multiplikator auf Slot-Gewinne.
 */

import {
  UPGRADE_CONFIGS,
  BASE_OFFLINE_HOURS,
  BASE_OFFLINE_RATE,
  BASE_DIAMOND_CHANCE,
  MIN_REEL_SPEED_FACTOR,
} from '@/constants/upgrades.constants';
import type { GameState, UpgradeId } from '@/types/game.types';

export function getUpgradeLevel(state: GameState, id: UpgradeId): number {
  return state[UPGRADE_CONFIGS[id].stateKey] ?? 0;
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const config = UPGRADE_CONFIGS[id];
  if (currentLevel >= config.maxLevel) return Infinity;
  return Math.floor(config.baseCost * Math.pow(config.costScaling, currentLevel));
}

export function isUpgradeMaxed(state: GameState, id: UpgradeId): boolean {
  return getUpgradeLevel(state, id) >= UPGRADE_CONFIGS[id].maxLevel;
}

export function canAffordUpgrade(state: GameState, id: UpgradeId): boolean {
  return state.coins >= getUpgradeCost(id, getUpgradeLevel(state, id));
}

/**
 * Kauft ein Upgrade. Gibt den unveränderten State zurück, wenn der Kauf nicht
 * möglich ist — der Aufrufer kann die Referenzgleichheit als Fehlschlag lesen.
 */
export function purchaseUpgrade(state: GameState, id: UpgradeId): GameState {
  const config = UPGRADE_CONFIGS[id];
  const level = getUpgradeLevel(state, id);
  const cost = getUpgradeCost(id, level);

  if (!Number.isFinite(cost) || state.coins < cost) return state;

  const next: GameState = {
    ...state,
    coins: state.coins - cost,
    [config.stateKey]: level + 1,
    totalUpgrades: (state.totalUpgrades ?? 0) + 1,
  };

  // idleIncomePerSecond wird gespiegelt, damit ältere Anzeigen konsistent bleiben.
  if (id === 'idleIncome') {
    next.idleIncomePerSecond = getIdleFlatBonus(next);
  }

  return next;
}

// ---------------------------------------------------------------------------
// Abgeleitete Effekte
// ---------------------------------------------------------------------------

/** Flacher Coin-Bonus pro Sekunde, unabhängig von Workern. */
export function getIdleFlatBonus(state: GameState): number {
  return getUpgradeLevel(state, 'idleIncome') * UPGRADE_CONFIGS.idleIncome.benefitPerLevel;
}

/** Multiplikator auf die Worker-CPS (1.0 = keine Verbesserung). */
export function getWorkerEfficiencyMultiplier(state: GameState): number {
  return 1 + getUpgradeLevel(state, 'workerEfficiency') * UPGRADE_CONFIGS.workerEfficiency.benefitPerLevel;
}

/** Multiplikator auf gewonnene XP. */
export function getXpMultiplier(state: GameState): number {
  return 1 + getUpgradeLevel(state, 'spinPower') * UPGRADE_CONFIGS.spinPower.benefitPerLevel;
}

/** Wahrscheinlichkeit, bei einem Spin einen Diamanten zu finden. */
export function getDiamondChance(state: GameState): number {
  return BASE_DIAMOND_CHANCE + getUpgradeLevel(state, 'luckyCharm') * UPGRADE_CONFIGS.luckyCharm.benefitPerLevel;
}

/** Maximal gutgeschriebene Offline-Stunden. */
export function getOfflineCapHours(state: GameState): number {
  return BASE_OFFLINE_HOURS + getUpgradeLevel(state, 'offlineEarnings');
}

/** Anteil der normalen CPS, der offline gutgeschrieben wird. */
export function getOfflineRate(state: GameState): number {
  return Math.min(1, BASE_OFFLINE_RATE + getUpgradeLevel(state, 'offlineEarnings') * 0.02);
}

/** Faktor auf alle Animationsdauern der Spin-Sequenz (kleiner = schneller). */
export function getReelSpeedFactor(state: GameState): number {
  const reduction = getUpgradeLevel(state, 'reelSpeed') * UPGRADE_CONFIGS.reelSpeed.benefitPerLevel;
  return Math.max(MIN_REEL_SPEED_FACTOR, 1 - reduction);
}

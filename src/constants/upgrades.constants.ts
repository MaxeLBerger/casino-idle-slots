/**
 * Upgrade Constants
 * Balance-Werte für das Upgrade-System.
 *
 * WICHTIG — Ökonomie-Invariante:
 * Kein Upgrade darf die Coin-Auszahlung der Slots multiplizieren. Die RTP jeder
 * Maschine liegt bewusst knapp unter 100 % (Golden Dragon: 98,72 %); ein
 * Gewinn-Multiplikator würde sie sofort über 100 % heben und die Ökonomie
 * wieder zur Gelddruckmaschine machen. Upgrades wirken daher ausschließlich auf
 * Idle-Einkommen, XP, Diamanten, Offline-Ertrag und Komfort.
 */

import type { UpgradeId, UpgradeDefinition } from '@/types/game.types';
import { formatDecimal } from '@/lib/utils';

export const UPGRADE_ORDER: UpgradeId[] = [
  'idleIncome',
  'workerEfficiency',
  'spinPower',
  'luckyCharm',
  'offlineEarnings',
  'reelSpeed',
];

export const UPGRADE_CONFIGS: Record<UpgradeId, UpgradeDefinition> = {
  idleIncome: {
    id: 'idleIncome',
    stateKey: 'idleIncomeLevel',
    name: 'Passives Einkommen',
    description: 'Deine Lounge verdient von allein.',
    baseCost: 150,
    costScaling: 1.25,
    benefitPerLevel: 2,
    maxLevel: 100,
    format: (level) => `+${level * 2} / Sek.`,
  },
  workerEfficiency: {
    id: 'workerEfficiency',
    stateKey: 'workerEfficiencyLevel',
    name: 'Personal-Effizienz',
    description: 'Dein ganzes Personal verdient mehr.',
    baseCost: 5000,
    costScaling: 1.3,
    benefitPerLevel: 0.05,
    maxLevel: 40,
    format: (level) => `+${level * 5} %`,
  },
  spinPower: {
    id: 'spinPower',
    stateKey: 'spinPowerLevel',
    name: 'Spin-Kraft',
    description: 'Jeder Spin bringt mehr Erfahrung.',
    baseCost: 250,
    costScaling: 1.35,
    benefitPerLevel: 0.15,
    maxLevel: 20,
    format: (level) => `+${level * 15} % XP`,
  },
  luckyCharm: {
    id: 'luckyCharm',
    stateKey: 'jackpotChanceLevel',
    name: 'Glücksbringer',
    description: 'Chance auf einen Diamanten pro Spin.',
    baseCost: 1200,
    costScaling: 1.4,
    benefitPerLevel: 0.0025,
    maxLevel: 20,
    format: (level) => `${formatDecimal((0.005 + level * 0.0025) * 100, 2)} %`,
  },
  offlineEarnings: {
    id: 'offlineEarnings',
    stateKey: 'offlineEarningsLevel',
    name: 'Nachtschicht',
    description: 'Dein Casino verdient auch, wenn du weg bist.',
    baseCost: 2000,
    costScaling: 1.4,
    benefitPerLevel: 1,
    maxLevel: 12,
    format: (level) =>
      `${BASE_OFFLINE_HOURS + level} Std., ${((BASE_OFFLINE_RATE + level * 0.02) * 100).toFixed(0)} %`,
  },
  reelSpeed: {
    id: 'reelSpeed',
    stateKey: 'reelSpeedLevel',
    name: 'Walzentempo',
    description: 'Die Walzen kommen schneller zum Stehen.',
    baseCost: 500,
    costScaling: 1.5,
    benefitPerLevel: 0.05,
    maxLevel: 10,
    format: (level) => `${level * 5} % schneller`,
  },
};

// Offline-Basiswerte (Level 0)
export const BASE_OFFLINE_HOURS = 4;
export const BASE_OFFLINE_RATE = 0.5;

// Diamanten-Fund pro Spin (Level 0 des Lucky Charm)
export const BASE_DIAMOND_CHANCE = 0.005;

// Untergrenze für die Animationsdauer, damit die Spin-Sequenz lesbar bleibt
export const MIN_REEL_SPEED_FACTOR = 0.5;

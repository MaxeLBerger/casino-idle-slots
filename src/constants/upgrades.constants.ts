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
    description: 'Deine Lounge wirft dauerhaft mehr Coins pro Sekunde ab.',
    baseCost: 150,
    costScaling: 1.25,
    benefitPerLevel: 2,
    maxLevel: 100,
    format: (level) => `+${level * 2}/s`,
  },
  workerEfficiency: {
    id: 'workerEfficiency',
    stateKey: 'workerEfficiencyLevel',
    name: 'Personal-Effizienz',
    description: 'Dein gesamtes Personal arbeitet effizienter.',
    baseCost: 5000,
    costScaling: 1.3,
    benefitPerLevel: 0.05,
    maxLevel: 40,
    format: (level) => `+${(level * 5).toFixed(0)}% Personal-Einkommen`,
  },
  spinPower: {
    id: 'spinPower',
    stateKey: 'spinPowerLevel',
    name: 'Spin-Kraft',
    description: 'Jeder Spin bringt deutlich mehr Erfahrung.',
    baseCost: 250,
    costScaling: 1.35,
    benefitPerLevel: 0.15,
    maxLevel: 20,
    format: (level) => `+${(level * 15).toFixed(0)}% XP`,
  },
  luckyCharm: {
    id: 'luckyCharm',
    stateKey: 'jackpotChanceLevel',
    name: 'Glücksbringer',
    description: 'Erhöht die Chance, beim Spin einen Diamanten zu finden.',
    baseCost: 1200,
    costScaling: 1.4,
    benefitPerLevel: 0.0025,
    maxLevel: 20,
    format: (level) => `${((0.005 + level * 0.0025) * 100).toFixed(2)}% pro Spin`,
  },
  offlineEarnings: {
    id: 'offlineEarnings',
    stateKey: 'offlineEarningsLevel',
    name: 'Nachtschicht',
    description: 'Längere Offline-Laufzeit und ein höherer Offline-Satz.',
    baseCost: 2000,
    costScaling: 1.4,
    benefitPerLevel: 1,
    maxLevel: 12,
    format: (level) =>
      `${BASE_OFFLINE_HOURS + level}h · ${((BASE_OFFLINE_RATE + level * 0.02) * 100).toFixed(0)}%`,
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
    format: (level) => `${(level * 5).toFixed(0)}% schneller`,
  },
};

// Offline-Basiswerte (Level 0)
export const BASE_OFFLINE_HOURS = 4;
export const BASE_OFFLINE_RATE = 0.5;

// Diamanten-Fund pro Spin (Level 0 des Lucky Charm)
export const BASE_DIAMOND_CHANCE = 0.005;

// Untergrenze für die Animationsdauer, damit die Spin-Sequenz lesbar bleibt
export const MIN_REEL_SPEED_FACTOR = 0.5;

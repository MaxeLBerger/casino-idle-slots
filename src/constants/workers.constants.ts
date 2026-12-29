// Worker asset paths (for avatar/visual display)
export const WORKER_ROLE_ASSETS: Record<string, string> = {
  cashier: '/assets/ui_items/ui_worker_dealer.webp',
  host: '/assets/ui_items/ui_worker_host.webp',
  security: '/assets/ui_items/ui_worker_security.webp',
  analyst: '/assets/ui_items/ui_worker_analyst.webp',
  vip_concierge: '/assets/ui_items/ui_worker_vip_concierge.webp',
  marketing: '/assets/ui_items/ui_worker_marketing.webp',
  technician: '/assets/ui_items/ui_worker_technician.webp',
  manager: '/assets/ui_items/ui_worker_elegant.webp',
};

import type { WorkerConfig, WorkerRoleId } from '@/types/game.types';

// Full worker configuration with economics.
// Der Record-Key ist an WorkerRoleId gebunden, damit Union und Konfiguration
// nicht wieder auseinanderlaufen können.
export const WORKER_CONFIGS: Record<WorkerRoleId, WorkerConfig> = {
  cashier: {
    roleId: 'cashier',
    name: 'Kassierer',
    description: 'Wickelt die Kasse ab. Verdient zuverlässig.',
    baseCost: 50,
    costMultiplier: 1.15,
    baseIncome: 1,
    incomePerLevel: 0.5,
    maxLevel: 100,
    unlockRequirement: null,
  },
  host: {
    roleId: 'host',
    name: 'Floor Host',
    description: 'Begrüßt Gäste und hält sie bei Laune.',
    baseCost: 200,
    costMultiplier: 1.18,
    baseIncome: 4,
    incomePerLevel: 2,
    maxLevel: 100,
    unlockRequirement: { type: 'worker', workerId: 'cashier', level: 5 },
  },
  security: {
    roleId: 'security',
    name: 'Sicherheitsdienst',
    description: 'Sorgt für Sicherheit und Ordnung im Casino.',
    baseCost: 1000,
    costMultiplier: 1.20,
    baseIncome: 15,
    incomePerLevel: 7,
    maxLevel: 100,
    unlockRequirement: { type: 'worker', workerId: 'host', level: 5 },
  },
  analyst: {
    roleId: 'analyst',
    name: 'Datenanalyst',
    description: 'Optimiert den Betrieb mit klugen Analysen.',
    baseCost: 5000,
    costMultiplier: 1.22,
    baseIncome: 50,
    incomePerLevel: 25,
    maxLevel: 100,
    unlockRequirement: { type: 'worker', workerId: 'security', level: 5 },
  },
  vip_concierge: {
    roleId: 'vip_concierge',
    name: 'VIP-Concierge',
    description: 'Kümmert sich nur um die High Roller.',
    baseCost: 25000,
    costMultiplier: 1.25,
    baseIncome: 200,
    incomePerLevel: 100,
    maxLevel: 100,
    unlockRequirement: { type: 'worker', workerId: 'analyst', level: 10 },
  },
  marketing: {
    roleId: 'marketing',
    name: 'Marketing-Profi',
    description: 'Lockt neue Gäste ins Casino.',
    baseCost: 100000,
    costMultiplier: 1.25,
    baseIncome: 750,
    incomePerLevel: 400,
    maxLevel: 100,
    unlockRequirement: { type: 'worker', workerId: 'vip_concierge', level: 10 },
  },
  technician: {
    roleId: 'technician',
    name: 'Automatentechniker',
    description: 'Wartet und verbessert die Automaten.',
    baseCost: 500000,
    costMultiplier: 1.28,
    baseIncome: 3000,
    incomePerLevel: 1500,
    maxLevel: 100,
    unlockRequirement: { type: 'worker', workerId: 'marketing', level: 15 },
  },
  manager: {
    roleId: 'manager',
    name: 'Casino-Manager',
    description: 'Hat alles im Griff. Die beste Einstellung überhaupt.',
    baseCost: 2500000,
    costMultiplier: 1.30,
    baseIncome: 12000,
    incomePerLevel: 6000,
    maxLevel: 100,
    unlockRequirement: { type: 'prestige', prestigePoints: 100 },
  },
};

// Order in which workers appear in the UI
export const WORKER_ORDER: WorkerRoleId[] = [
  'cashier',
  'host',
  'security',
  'analyst',
  'vip_concierge',
  'marketing',
  'technician',
  'manager',
];

/** Nachschlagen mit beliebiger Id, etwa aus einem gespeicherten Stand. */
export function getWorkerConfig(workerId: string): WorkerConfig | undefined {
  const configs: Partial<Record<string, WorkerConfig>> = WORKER_CONFIGS;
  return configs[workerId];
}

// Calculate the cost to upgrade a worker to the next level
export function getWorkerUpgradeCost(workerId: string, currentLevel: number): number {
  const config = getWorkerConfig(workerId);
  if (!config) return Infinity;
  if (currentLevel >= config.maxLevel) return Infinity;
  return Math.floor(config.baseCost * Math.pow(config.costMultiplier, currentLevel));
}

// Calculate the income per second for a worker at a given level
export function getWorkerIncome(workerId: string, level: number): number {
  const config = getWorkerConfig(workerId);
  if (!config || level <= 0) return 0;
  return config.baseIncome + config.incomePerLevel * (level - 1);
}

/**
 * Game Constants
 * Zentrale Spielkonstanten und Konfiguration
 */

import {
  EventTokenId,
  GameConfig,
  GameState,
  PlayerPreferences,
} from '@/types';
import { SLOT_MACHINE_CONFIGS } from './slot.constants';

const EVENT_TOKEN_IDS: EventTokenId[] = [
  'eventTokenDragonJade',
  'eventTokenSapphire',
  'eventTokenEmerald',
  'eventTokenRoyal',
  'eventTokenCelestial',
  'limitedPass',
];

export const createDefaultEventTokenBalances = (): Record<EventTokenId, number> =>
  EVENT_TOKEN_IDS.reduce((acc, token) => {
    acc[token] = 0;
    return acc;
  }, {} as Record<EventTokenId, number>);

export const DEFAULT_EVENT_TOKEN_BALANCES = createDefaultEventTokenBalances();

export const DEFAULT_PLAYER_PREFERENCES: PlayerPreferences = {
  soundEnabled: true,
  musicEnabled: true,
  hapticsEnabled: true,
  autoSpinBatchSize: 10,
};

const DEFAULT_BET = SLOT_MACHINE_CONFIGS[0]?.betOptions?.[0] ?? 10;

// ============================================================================
// GAME CONFIGURATION
// ============================================================================

export const GAME_CONFIG: GameConfig = {
  SPIN_COST: 10,
  STARTING_COINS: 200,
  MAX_OFFLINE_HOURS: 4,
  PRESTIGE_EARNINGS_REQUIREMENT: 10000,
  JACKPOT_CHANCE: 0.03,
  ULTRA_JACKPOT_CHANCE: 0.005,
};

// ============================================================================
// DEFAULT GAME STATE
// ============================================================================

export const DEFAULT_GAME_STATE: GameState = {
  // Currency & Resources
  coins: GAME_CONFIG.STARTING_COINS,
  prestigePoints: 0,
  diamonds: 0,
  eventTokenBalances: createDefaultEventTokenBalances(),
  totalPrestigeEarned: 0,
  
  // Player Progress
  level: 1,
  experience: 0,
  totalSpins: 0,
  totalWins: 0,
  biggestWin: 0,
  totalEarnings: 0,
  lifetimeEarnings: 0,
  lifetimeSpins: 0,
  lifetimeWins: 0,
  lifetimeBiggestWin: 0,
  
  // Streaks & Combos
  winStreak: 0,
  maxWinStreak: 0,
  loginStreak: 0,
  
  // Upgrades
  spinPowerLevel: 0,
  spinMultiplier: 1,
  idleIncomeLevel: 0,
  idleIncomePerSecond: 0,
  reelSpeedLevel: 0,
  jackpotChanceLevel: 0,
  workerEfficiencyLevel: 0,
  offlineEarningsLevel: 0,
  totalUpgrades: 0,
  
  // Slot Machines
  currentSlotMachine: 0,
  unlockedSlotMachines: [0],
  currentBet: DEFAULT_BET,
  
  // Achievements & Challenges
  unlockedAchievements: [],
  achievementProgress: {},
  dailyChallengeDate: '',
  dailyChallengeRule: 1,
  dailyChallengeProgress: 0,
  dailyChallengeCompleted: false,
  dailyChallengeClaimed: false,
  dailyChallengeBaseline: { spins: 0, wins: 0, earnings: 0 },
  avatarId: 'highRoller',
  preferences: { ...DEFAULT_PLAYER_PREFERENCES },
  hasCompletedOnboarding: false,
  
  // Workers - Record of workerId to level (0 = not hired, starts empty)
  workers: {},
  
  // Prestige level (times prestiged)
  prestigeLevel: 0,
  
  // Timestamps
  lastTimestamp: Date.now(),
  lastLoginDate: '',
  loginDateIsLocal: false,
  spinHistory: [],
};

// ============================================================================
// UPGRADE CONFIGURATION
// ============================================================================

export const UPGRADE_BASE_COSTS = {
  SPIN_POWER: 50,
  IDLE_INCOME: 100,
} as const;

export const UPGRADE_SCALING = {
  COST_MULTIPLIER: 1.5,
  SPIN_POWER_BENEFIT: 0.5,
  IDLE_INCOME_BENEFIT: 1,
} as const;

// ============================================================================
// LEVEL & EXPERIENCE
// ============================================================================

// Die XP-Kurve selbst lebt in lib/progression (getXpForNextLevel) — sie wächst
// pro Level und lässt sich nicht als eine Konstante ausdrücken.
export const XP_REWARDS = {
  SPIN: 2,
  WIN: 10,
  UPGRADE: 5,
  ACHIEVEMENT: 50,
  PRESTIGE: 100,
  DAILY_CHALLENGE: 50,
} as const;

// ============================================================================
// PRESTIGE CONFIGURATION
// ============================================================================

export const PRESTIGE_CONFIG = {
  // Base multiplier per prestige point (25% per point - Massive Dopamine Boost!)
  MULTIPLIER_PER_POINT: 0.25,
  // Starting coins bonus per prestige point
  STARTING_COINS_BONUS: 500,
  // Prestige point scaling based on earnings tiers
  EARNINGS_TIERS: [
    { threshold: 10000, points: 1 },
    { threshold: 25000, points: 2 },
    { threshold: 50000, points: 3 },
    { threshold: 100000, points: 5 },
    { threshold: 250000, points: 8 },
    { threshold: 500000, points: 12 },
    { threshold: 1000000, points: 20 },
  ],
  // Milestone bonuses
  MILESTONES: [
    { points: 5, bonus: 'Sapphire Room öffnet, +50 % Personal-Einkommen', multiplier: 0.50 },
    { points: 10, bonus: 'Emerald Suite öffnet, +100 % Personal-Einkommen', multiplier: 1.00 },
    { points: 25, bonus: '+250 % Personal-Einkommen', multiplier: 2.50 },
    { points: 50, bonus: 'Golden Dragon öffnet, +500 % Personal-Einkommen', multiplier: 5.00 },
  ],
} as const;

// ============================================================================
// PRESTIGE RANK ASSETS
// Maps all 9 prestige ranks to available badge assets.
// Note: novice uses bronze, master/grandmaster/legend use diamond until proper assets exist.
// ============================================================================

export const PRESTIGE_RANK_ASSETS = {
  novice: '/assets/ranks/rank_bronze.webp',      // Starter rank uses bronze
  bronze: '/assets/ranks/rank_bronze.webp',
  silver: '/assets/ranks/rank_silver.webp',
  gold: '/assets/ranks/rank_gold.webp',
  platinum: '/assets/ranks/rank_platin.webp',
  diamond: '/assets/ranks/rank_diamond.webp',
  master: '/assets/ranks/rank_diamond.webp',     // TODO: Add rank_master.png
  grandmaster: '/assets/ranks/rank_diamond.webp', // TODO: Add rank_grandmaster.png
  legend: '/assets/ranks/rank_diamond.webp',     // TODO: Add rank_legend.png
} as const;

// ============================================================================
// STORAGE KEYS
// ============================================================================

export const STORAGE_KEYS = {
  GAME_STATE: 'casino-game-state',
  USER_PREFERENCES: 'user-preferences',
} as const;

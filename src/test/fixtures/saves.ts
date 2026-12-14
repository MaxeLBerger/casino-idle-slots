/**
 * Spielstände für die Charakterisierungstests. Die "alten" Stände bilden ab, was
 * frühere Versionen geschrieben haben; sie müssen lesbar bleiben.
 */
import type { GameState } from '@/types/game.types';

/**
 * Jedes Feld hat einen Wert, der vom Standard abweicht. `Required` und der
 * Schlüsselvergleich im Test sorgen dafür, dass ein neues GameState-Feld hier
 * eingetragen werden muss.
 */
export const FULL_STATE: Required<GameState> = {
  coins: 123_456,
  prestigePoints: 12,
  diamonds: 34,
  eventTokenBalances: {
    eventTokenDragonJade: 1,
    eventTokenSapphire: 2,
    eventTokenEmerald: 3,
    eventTokenRoyal: 4,
    eventTokenCelestial: 5,
    limitedPass: 6,
  },
  totalPrestigeEarned: 15,
  level: 7,
  experience: 2500,
  totalSpins: 80,
  totalWins: 20,
  biggestWin: 900,
  totalEarnings: 4000,
  lifetimeEarnings: 90_000,
  lifetimeSpins: 700,
  lifetimeWins: 150,
  lifetimeBiggestWin: 5200,
  winStreak: 2,
  maxWinStreak: 6,
  loginStreak: 3,
  spinPowerLevel: 4,
  spinMultiplier: 2,
  idleIncomeLevel: 5,
  idleIncomePerSecond: 10,
  reelSpeedLevel: 2,
  jackpotChanceLevel: 3,
  workerEfficiencyLevel: 1,
  offlineEarningsLevel: 2,
  totalUpgrades: 17,
  currentSlotMachine: 1,
  unlockedSlotMachines: [0, 1, 2],
  currentBet: 100,
  unlockedAchievements: ['first-spin', 'first-win'],
  achievementProgress: { jackpotsHit: 2 },
  dailyChallengeDate: '2026-12-13',
  dailyChallengeRule: 2,
  dailyChallengeProgress: 9,
  dailyChallengeCompleted: true,
  dailyChallengeClaimed: true,
  dailyChallengeBaseline: { spins: 600, wins: 140, earnings: 80_000 },
  avatarId: 'dealer',
  preferences: {
    soundEnabled: false,
    musicEnabled: false,
    hapticsEnabled: false,
    autoSpinBatchSize: 25,
  },
  hasCompletedOnboarding: true,
  workers: { cashier: 6, host: 2 },
  prestigeLevel: 4,
  lastTimestamp: 1_000,
  lastLoginDate: '2026-12-13',
  loginDateIsLocal: true,
  spinHistory: [
    {
      id: 'spin-1',
      timestamp: Date.parse('2026-12-13T10:00:00.000Z'),
      betAmount: 100,
      winAmount: 430,
      isWin: true,
      symbols: ['cherry', 'cherry', 'cherry'],
      machineName: 'Classic',
      multiplier: 4.3,
      winTier: 'small',
      winningIndices: [0, 1, 2],
    },
  ],
};

/** Alter Stand: Worker als Array, verschachtelte Objekte fehlen oder sind unvollständig. */
export const LEGACY_WORKER_ARRAY_STATE = {
  coins: 5000,
  level: 3,
  workers: [{ role: 'cashier', level: 2, isUnlocked: true, efficiencyBonus: 0 }],
  preferences: { soundEnabled: false },
  eventTokenBalances: { eventTokenRoyal: 7 },
  dailyChallengeBaseline: { spins: 4 },
  unlockedSlotMachines: [],
  unlockedAchievements: null,
  spinHistory: 'kaputt',
};

export const BROKEN_JSON = '{"version":1,"savedAt":1,"state":{"coins":999';

/** Zeile der Tabelle `game_states` aus der Zeit vor den getrennten Lauf-/Lifetime-Feldern. */
export const LEGACY_SUPABASE_ROW = {
  user_id: 'user-1',
  coins: 777,
  level: 2,
  experience: 150,
  prestige_points: 3,
  slots_unlocked: [0, 1],
  statistics: { totalEarnings: 4321, totalSpins: 40, totalWins: 8, biggestWin: 250 },
  updated_at: '2026-12-13T08:00:00.000Z',
};

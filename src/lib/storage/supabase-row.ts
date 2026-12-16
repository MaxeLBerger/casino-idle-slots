import type { GameState } from '@/types/game.types'
import { mergeWithDefaults } from './save-format'

/**
 * Zuordnung GameState zu einer Zeile der Tabelle `game_states` und zurück, als
 * reine Funktionen. Die Zuordnung ist unverändert gegenüber v1; mehrere Felder
 * haben bewusst Rückfallwerte für ältere Zeilen.
 */

/** `prestigeRank` kennt GameState nicht, reist aber seit v1 mit der Zeile mit. */
type PersistedState = GameState & { prestigeRank?: string }

function todayUtc(): string {
  return new Date().toISOString().split('T')[0] ?? ''
}

type GameStateRow = ReturnType<typeof toGameStateRow>

/** So kann eine Zeile zurückkommen: ältere Zeilen haben Spalten und JSON-Felder nicht. */
export type LoadedRow = Partial<Omit<GameStateRow, 'upgrades' | 'statistics' | 'daily_challenges' | 'preferences'>> & {
  upgrades?: Partial<GameStateRow['upgrades']> | null
  statistics?: Partial<GameStateRow['statistics']> | null
  daily_challenges?: Partial<GameStateRow['daily_challenges'][number]>[] | null
  preferences?: Partial<GameStateRow['preferences']> | null
  slots_unlocked?: number[] | null
  updated_at?: string | null
}

/** Zeile der Tabelle `game_states`. Die Zuordnung ist unverändert gegenüber v1. */
export function toGameStateRow(data: PersistedState, uid: string) {
  return {
    user_id: uid,
    coins: data.coins || 0,
    diamonds: data.diamonds || 0,
    level: data.level || 1,
    experience: data.experience || 0,
    prestige_points: data.prestigePoints || 0,
    prestige_level: data.prestigeLevel || 0,
    prestige_rank: data.prestigeRank || 'bronze',
    unlocked_slot_machines: data.unlockedSlotMachines || [0],
    // Die Tabelle hat feste Spalten; zusätzliche Felder reisen in den
    // vorhandenen JSON-Spalten mit, damit das Schema unverändert bleibt.
    upgrades: {
      spinPowerLevel: data.spinPowerLevel || 0,
      idleIncomeLevel: data.idleIncomeLevel || 0,
      spinMultiplier: data.spinMultiplier || 1,
      idleIncomePerSecond: data.idleIncomePerSecond || 0,
      reelSpeedLevel: data.reelSpeedLevel || 0,
      jackpotChanceLevel: data.jackpotChanceLevel || 0,
      workerEfficiencyLevel: data.workerEfficiencyLevel || 0,
      offlineEarningsLevel: data.offlineEarningsLevel || 0
    },
    achievements: data.unlockedAchievements || [],
    statistics: {
      totalSpins: data.totalSpins || 0,
      biggestWin: data.biggestWin || 0,
      // Save cumulative total for Leaderboard compatibility
      totalEarnings: (data.totalEarnings || 0) + (data.lifetimeEarnings || 0),
      // Save separate fields for state restoration
      currentRunEarnings: data.totalEarnings || 0,
      lifetimeEarnings: data.lifetimeEarnings || 0,
      lifetimeSpins: data.lifetimeSpins || 0,
      lifetimeWins: data.lifetimeWins || 0,
      lifetimeBiggestWin: data.lifetimeBiggestWin || 0,
      loginDateIsLocal: data.loginDateIsLocal || false,
      totalWins: data.totalWins || 0,
      winStreak: data.winStreak || 0,
      maxWinStreak: data.maxWinStreak || 0,
      totalUpgrades: data.totalUpgrades || 0,
      totalPrestigeEarned: data.totalPrestigeEarned || 0,
      currentSlotMachine: data.currentSlotMachine || 0,
      currentBet: data.currentBet || 0,
      achievementProgress: data.achievementProgress || {},
      lastSeenAt: Date.now()
    },
    daily_challenges: [{
      date: data.dailyChallengeDate || todayUtc(),
      progress: data.dailyChallengeProgress || 0,
      completed: data.dailyChallengeCompleted || false,
      claimed: data.dailyChallengeClaimed || false,
      baseline: data.dailyChallengeBaseline || { spins: 0, wins: 0, earnings: 0 },
      rule: data.dailyChallengeRule || 1
    }],
    event_token_balances: data.eventTokenBalances || {},
    preferences: {
      ...(data.preferences || {}),
      hasCompletedOnboarding: data.hasCompletedOnboarding || false
    },
    workers: data.workers || {},
    spin_history: (data.spinHistory || []).slice(0, 50), // Optimistic save batching: only sync tail window
    avatar: { id: data.avatarId || 'male' },
    last_daily_reset: data.dailyChallengeDate || null,
    last_login_date: data.lastLoginDate || todayUtc(),
    login_streak: data.loginStreak || 1,
    last_spin_at: data.spinHistory?.[0]?.timestamp ? new Date(data.spinHistory[0].timestamp).toISOString() : null
  }
}

/** Zeile zurück in einen GameState; `savedAt` ist die Basis für Offline-Einkommen. */
export function fromGameStateRow(data: LoadedRow, defaultValue: GameState): { state: GameState; savedAt: number } {
  const daily = data.daily_challenges?.[0]
  const prefs = data.preferences || {}
  const savedAt = data.statistics?.lastSeenAt ?? (data.updated_at ? new Date(data.updated_at).getTime() : Date.now())

  const state = mergeWithDefaults(defaultValue, {
    coins: data.coins,
    diamonds: data.diamonds || 0,
    level: data.level,
    experience: data.experience,
    prestigePoints: data.prestige_points,
    prestigeLevel: data.prestige_level || 0,
    prestigeRank: data.prestige_rank || 'bronze',
    unlockedSlotMachines: data.unlocked_slot_machines || data.slots_unlocked || [0],
    spinPowerLevel: data.upgrades?.spinPowerLevel || 0,
    idleIncomeLevel: data.upgrades?.idleIncomeLevel || 0,
    spinMultiplier: data.upgrades?.spinMultiplier || 1,
    idleIncomePerSecond: data.upgrades?.idleIncomePerSecond || 0,
    reelSpeedLevel: data.upgrades?.reelSpeedLevel || 0,
    jackpotChanceLevel: data.upgrades?.jackpotChanceLevel || 0,
    workerEfficiencyLevel: data.upgrades?.workerEfficiencyLevel || 0,
    offlineEarningsLevel: data.upgrades?.offlineEarningsLevel || 0,
    unlockedAchievements: data.achievements || [],
    achievementProgress: data.statistics?.achievementProgress || {},
    totalSpins: data.statistics?.totalSpins || 0,
    biggestWin: data.statistics?.biggestWin || 0,
    // Restore current run earnings from specific field, fallback to totalEarnings if missing (legacy support)
    // If currentRunEarnings is present, totalEarnings in DB is the cumulative total (Lifetime + Current)
    totalEarnings: data.statistics?.currentRunEarnings ?? data.statistics?.totalEarnings ?? 0,
    lifetimeEarnings: data.statistics?.lifetimeEarnings || 0,
    lifetimeSpins: data.statistics?.lifetimeSpins ?? data.statistics?.totalSpins ?? 0,
    lifetimeWins: data.statistics?.lifetimeWins ?? data.statistics?.totalWins ?? 0,
    lifetimeBiggestWin: data.statistics?.lifetimeBiggestWin ?? data.statistics?.biggestWin ?? 0,
    totalWins: data.statistics?.totalWins || 0,
    winStreak: data.statistics?.winStreak || 0,
    maxWinStreak: data.statistics?.maxWinStreak || 0,
    totalUpgrades: data.statistics?.totalUpgrades || 0,
    totalPrestigeEarned: data.statistics?.totalPrestigeEarned || 0,
    currentSlotMachine: data.statistics?.currentSlotMachine || 0,
    currentBet: data.statistics?.currentBet || defaultValue.currentBet,
    dailyChallengeDate: daily?.date || '',
    dailyChallengeRule: daily?.rule || 1,
    dailyChallengeProgress: daily?.progress || 0,
    dailyChallengeCompleted: daily?.completed || false,
    dailyChallengeClaimed: daily?.claimed || false,
    dailyChallengeBaseline: daily?.baseline || { spins: 0, wins: 0, earnings: 0 },
    eventTokenBalances: data.event_token_balances || {},
    preferences: prefs,
    hasCompletedOnboarding: prefs.hasCompletedOnboarding || false,
    workers: data.workers || {},
    spinHistory: data.spin_history || [],
    avatarId: data.avatar?.id || defaultValue.avatarId,
    lastLoginDate: data.last_login_date || '',
    loginDateIsLocal: data.statistics?.loginDateIsLocal || false,
    loginStreak: data.login_streak || 0,
    lastTimestamp: savedAt
  } as unknown as Partial<GameState>)

  return { state, savedAt }
}

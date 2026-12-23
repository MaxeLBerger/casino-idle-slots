/**
 * Progression System
 * XP/Level, Achievement-Auswertung und Tagesaufgaben.
 *
 * Alle Funktionen hier sind pur: sie bekommen einen GameState und geben einen
 * neuen zurück. Die Seiteneffekte (Toasts, Sounds) macht der Aufrufer anhand
 * der zurückgegebenen Belohnungsliste.
 *
 * Konvention für Zähler:
 *   totalX     — aktueller Prestige-Lauf, wird beim Prestige zurückgesetzt
 *   lifetimeX  — läuft dauerhaft weiter und wird beim Prestige NICHT verändert
 *                (die Spin-Logik schreibt beide Zähler direkt fort)
 */

import {
  ACHIEVEMENTS,
  DAILY_CHALLENGE_RULE,
  generateDailyChallenge,
  type Achievement,
  type DailyChallenge,
} from '@/lib/achievements';
import { UPGRADE_CONFIGS } from '@/constants/upgrades.constants';
import { getXpMultiplier } from '@/lib/upgrades';
import { XP_REWARDS } from '@/constants/game.constants';
import type { GameState, UpgradeId } from '@/types/game.types';

// ---------------------------------------------------------------------------
// XP & Level
// ---------------------------------------------------------------------------

/** XP, die von `level` auf `level + 1` benötigt werden. */
export function getXpForNextLevel(level: number): number {
  return Math.round(100 * Math.pow(Math.max(1, level), 1.25));
}

/** Gesamt-XP, die zum Erreichen von `level` nötig waren. */
function getXpTotalForLevel(level: number): number {
  let total = 0;
  for (let l = 1; l < level; l++) total += getXpForNextLevel(l);
  return total;
}

export interface LevelProgress {
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  progress: number; // 0..1
}

export function getLevelProgress(experience: number, level: number): LevelProgress {
  const consumed = getXpTotalForLevel(level);
  const xpForNext = getXpForNextLevel(level);
  const xpIntoLevel = Math.max(0, Math.min(experience - consumed, xpForNext));
  return {
    level,
    xpIntoLevel,
    xpForNext,
    progress: xpForNext > 0 ? xpIntoLevel / xpForNext : 0,
  };
}

/** Diamanten-Belohnung für das Erreichen eines Levels. */
export function getLevelUpDiamonds(level: number): number {
  return level % 5 === 0 ? 10 : 2;
}

export interface XpResult {
  state: GameState;
  levelsGained: number;
  diamondsGained: number;
}

/**
 * Vergibt XP (inklusive Spin-Power-Bonus) und wickelt alle dadurch ausgelösten
 * Level-Ups ab.
 */
export function grantXp(state: GameState, baseAmount: number, applyMultiplier = true): XpResult {
  const amount = Math.max(0, Math.round(baseAmount * (applyMultiplier ? getXpMultiplier(state) : 1)));
  if (amount === 0) return { state, levelsGained: 0, diamondsGained: 0 };

  const experience = (state.experience ?? 0) + amount;
  let level = state.level ?? 1;
  let levelsGained = 0;
  let diamondsGained = 0;

  // Schleifen-Obergrenze, damit ein absurder XP-Batch die UI nicht einfriert.
  while (levelsGained < 100 && experience >= getXpTotalForLevel(level) + getXpForNextLevel(level)) {
    level += 1;
    levelsGained += 1;
    diamondsGained += getLevelUpDiamonds(level);
  }

  return {
    state: {
      ...state,
      experience,
      level,
      diamonds: (state.diamonds ?? 0) + diamondsGained,
    },
    levelsGained,
    diamondsGained,
  };
}

// ---------------------------------------------------------------------------
// Achievements
// ---------------------------------------------------------------------------

function maxUpgradeLevel(state: GameState): number {
  return (Object.keys(UPGRADE_CONFIGS) as UpgradeId[]).reduce(
    (max, id) => Math.max(max, state[UPGRADE_CONFIGS[id].stateKey] ?? 0),
    0,
  );
}

/** Aktueller Fortschrittswert je Achievement. */
const ACHIEVEMENT_VALUE: Record<string, (s: GameState) => number> = {
  'first-spin': s => s.lifetimeSpins ?? 0,
  'spin-master': s => s.lifetimeSpins ?? 0,
  'spin-legend': s => s.lifetimeSpins ?? 0,
  'first-win': s => s.lifetimeWins ?? 0,
  'big-winner': s => s.lifetimeBiggestWin ?? 0,
  'mega-winner': s => s.lifetimeBiggestWin ?? 0,
  'jackpot-hunter': s => s.achievementProgress?.jackpotsHit ?? 0,
  'jackpot-legend': s => s.lifetimeBiggestWin ?? 0,
  'ultra-jackpot-master': s => s.lifetimeBiggestWin ?? 0,
  'cosmic-fortune': s => s.lifetimeBiggestWin ?? 0,
  'millionaire': s => s.lifetimeEarnings ?? 0,
  'upgrade-beginner': s => s.totalUpgrades ?? 0,
  'upgrade-expert': maxUpgradeLevel,
  'prestige-first': s => s.prestigeLevel ?? 0,
  'prestige-veteran': s => s.prestigePoints ?? 0,
  'prestige-champion': s => s.prestigePoints ?? 0,
  'prestige-legend': s => s.prestigePoints ?? 0,
  'prestige-god': s => s.prestigePoints ?? 0,
  'lucky-streak': s => s.maxWinStreak ?? 0,
  'dedicated-player': s => s.loginStreak ?? 0,
};

export function getAchievementProgress(state: GameState, achievement: Achievement): number {
  return ACHIEVEMENT_VALUE[achievement.id]?.(state) ?? 0;
}

/** Diamanten pro freigeschaltetem Achievement. */
export const ACHIEVEMENT_DIAMONDS = 5;

/** Diamanten für die geschaffte Tagesaufgabe. */
export const DAILY_CHALLENGE_DIAMONDS = 10;

export interface AchievementResult {
  state: GameState;
  unlocked: Achievement[];
}

/**
 * Prüft alle Achievements und schaltet erreichte frei. Belohnungen (Coins,
 * Prestige, Diamanten, XP) werden direkt gutgeschrieben.
 */
export function evaluateAchievements(state: GameState): AchievementResult {
  const already = new Set(state.unlockedAchievements ?? []);
  const unlocked: Achievement[] = [];

  let next = state;
  for (const achievement of ACHIEVEMENTS) {
    if (already.has(achievement.id)) continue;
    if (getAchievementProgress(next, achievement) < achievement.requirement) continue;

    unlocked.push(achievement);
    next = {
      ...next,
      unlockedAchievements: [...(next.unlockedAchievements ?? []), achievement.id],
      coins: next.coins + achievement.rewardCoins,
      totalEarnings: (next.totalEarnings ?? 0) + achievement.rewardCoins,
      lifetimeEarnings: (next.lifetimeEarnings ?? 0) + achievement.rewardCoins,
      prestigePoints: (next.prestigePoints ?? 0) + (achievement.rewardPrestige ?? 0),
      diamonds: (next.diamonds ?? 0) + ACHIEVEMENT_DIAMONDS,
    };
    // XP ohne Spin-Power-Bonus — der gilt nur für Spins.
    next = grantXp(next, XP_REWARDS.ACHIEVEMENT, false).state;
  }

  return { state: next, unlocked };
}

// ---------------------------------------------------------------------------
// Tagesaufgaben
// ---------------------------------------------------------------------------

/** Kalendertag des Spielers (Ortszeit) als `JJJJ-MM-TT`. */
export function getTodayKey(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Tagesschlüssel in UTC, wie ihn ältere Stände gespeichert haben. */
function getUtcDayKey(now: Date): string {
  return now.toISOString().split('T')[0] ?? '';
}

export function getDailyChallenge(state: GameState): DailyChallenge {
  return state.dailyChallengeDate
    ? generateDailyChallenge(state.dailyChallengeDate, state.dailyChallengeRule)
    : generateDailyChallenge(getTodayKey());
}

/** Setzt die Tagesaufgabe zurück, wenn ein neuer Tag begonnen hat. */
export function rolloverDailyChallenge(state: GameState, now = new Date()): GameState {
  const today = getTodayKey(now);
  if (state.dailyChallengeDate === today) return state;
  // Umstieg: eine nach UTC begonnene Aufgabe läuft zu Ende, solange ihr UTC-Tag dauert.
  if (state.dailyChallengeRule < DAILY_CHALLENGE_RULE && state.dailyChallengeDate === getUtcDayKey(now)) {
    return state;
  }

  return {
    ...state,
    dailyChallengeDate: today,
    dailyChallengeRule: DAILY_CHALLENGE_RULE,
    dailyChallengeProgress: 0,
    dailyChallengeCompleted: false,
    dailyChallengeClaimed: false,
    dailyChallengeBaseline: {
      spins: state.lifetimeSpins ?? 0,
      wins: state.lifetimeWins ?? 0,
      earnings: state.lifetimeEarnings ?? 0,
    },
  };
}

/**
 * Schreibt den Fortschritt der Tagesaufgabe fort.
 * `lastWinAmount` wird nur für den "bigWin"-Typ gebraucht.
 *
 * Vor dem Hochzählen der Zähler muss `rolloverDailyChallenge` gelaufen sein,
 * sonst landet die Aktion in der Baseline des neuen Tages und zählt nicht.
 */
export function updateDailyChallengeProgress(state: GameState, lastWinAmount = 0, now = new Date()): GameState {
  const rolled = rolloverDailyChallenge(state, now);
  if (rolled.dailyChallengeCompleted) return rolled;

  const challenge = getDailyChallenge(rolled);
  const baseline = rolled.dailyChallengeBaseline ?? { spins: 0, wins: 0, earnings: 0 };

  let progress = rolled.dailyChallengeProgress ?? 0;
  switch (challenge.type) {
    case 'spins':
      progress = (rolled.lifetimeSpins ?? 0) - baseline.spins;
      break;
    case 'wins':
      progress = (rolled.lifetimeWins ?? 0) - baseline.wins;
      break;
    case 'earnings':
      progress = (rolled.lifetimeEarnings ?? 0) - baseline.earnings;
      break;
    case 'bigWin':
      progress = Math.max(progress, lastWinAmount);
      break;
  }

  progress = Math.max(0, progress);
  return {
    ...rolled,
    dailyChallengeProgress: progress,
    dailyChallengeCompleted: progress >= challenge.target,
  };
}

export interface DailyClaimResult {
  state: GameState;
  claimed: DailyChallenge | null;
}

/** Löst die Belohnung der abgeschlossenen Tagesaufgabe ein. */
export function claimDailyChallenge(state: GameState): DailyClaimResult {
  if (!state.dailyChallengeCompleted || state.dailyChallengeClaimed) {
    return { state, claimed: null };
  }

  const challenge = getDailyChallenge(state);
  let next: GameState = {
    ...state,
    dailyChallengeClaimed: true,
    coins: state.coins + challenge.reward,
    totalEarnings: (state.totalEarnings ?? 0) + challenge.reward,
    lifetimeEarnings: (state.lifetimeEarnings ?? 0) + challenge.reward,
    prestigePoints: (state.prestigePoints ?? 0) + (challenge.rewardPrestige ?? 0),
    diamonds: (state.diamonds ?? 0) + DAILY_CHALLENGE_DIAMONDS,
  };
  next = grantXp(next, XP_REWARDS.DAILY_CHALLENGE, false).state;

  return { state: next, claimed: challenge };
}

// ---------------------------------------------------------------------------
// Login-Streak
// ---------------------------------------------------------------------------

/** Aktualisiert die Login-Serie beim Start einer Sitzung. */
export function updateLoginStreak(state: GameState, now = new Date()): GameState {
  const today = getTodayKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);

  const last = state.lastLoginDate;
  let sameDay = last === today;
  let wasYesterday = last === getTodayKey(yesterday);

  // Umstieg: ein alter Stand trägt ein UTC-Datum. Einmalig gilt die Serie auch
  // dann als ununterbrochen, wenn sie nur in UTC passt.
  if (!state.loginDateIsLocal && !sameDay && !wasYesterday) {
    sameDay = last === getUtcDayKey(now);
    wasYesterday = last === getUtcDayKey(yesterday);
  }

  let loginStreak = 1;
  if (sameDay) loginStreak = state.loginStreak || 1;
  else if (wasYesterday) loginStreak = (state.loginStreak ?? 0) + 1;

  if (state.loginDateIsLocal && last === today && state.loginStreak === loginStreak) return state;

  return { ...state, lastLoginDate: today, loginDateIsLocal: true, loginStreak };
}

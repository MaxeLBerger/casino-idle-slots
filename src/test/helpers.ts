import { act } from '@testing-library/react';
import { vi } from 'vitest';
import { DEFAULT_GAME_STATE } from '@/constants/game.constants';
import type { GameState } from '@/types/game.types';

/** Feste Systemzeit aller zeitabhängigen Tests (Mittag UTC, damit der Tag in jeder Zeitzone stimmt). */
const FIXED_NOW = new Date('2026-12-14T12:00:00.000Z');
export const TODAY = '2026-12-14';
export const STORAGE_KEY = 'casino-idle-slots:v1';

export function useFixedClock() {
  vi.useFakeTimers();
  vi.setSystemTime(FIXED_NOW);
}

export function makeState(overrides: Partial<GameState> = {}): GameState {
  return { ...structuredClone(DEFAULT_GAME_STATE), ...overrides };
}

/**
 * Lässt Timer in kleinen Schritten ablaufen. Zwischen den Schritten rendert React
 * wie im Browser, sodass Refs und Effekte den neuen State sehen.
 */
export async function advance(ms: number, step = 50) {
  for (let done = 0; done < ms; done += step) {
    await act(() => vi.advanceTimersByTimeAsync(Math.min(step, ms - done)));
  }
}

/** Offene Promises abarbeiten, ohne die Uhr zu bewegen. */
export async function flush() {
  await act(() => vi.advanceTimersByTimeAsync(0));
}

export function writeSave(state: unknown, savedAt = Date.now(), version = 1) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version, savedAt, state }));
}

export function readSave(): { version: number; savedAt: number; state: GameState } | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? (JSON.parse(raw) as { version: number; savedAt: number; state: GameState }) : null;
}

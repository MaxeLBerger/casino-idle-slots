/** Ist-Verhalten des Idle-Einkommens. */
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  calculateBaseCPS,
  calculateCurrentCPS,
  calculateOfflineEarnings,
  calculateTotalCPS,
  canUnlockWorker,
  useGameLoop,
} from '@/hooks/game/useGameLoop';
import { advance, makeState, useFixedClock } from '@/test/helpers';
import type { GameState } from '@/types/game.types';

const HOUR = 3_600_000;

beforeEach(useFixedClock);
afterEach(() => vi.useRealTimers());

function runLoop(state: GameState, isActive = true) {
  const earned: number[] = [];
  const addCoins = (amount: number) => earned.push(amount);
  const view = renderHook(
    ({ gameState, active }) => useGameLoop(gameState, addCoins, active),
    { initialProps: { gameState: state, active: isActive } },
  );
  return { earned, ...view };
}

describe('CPS', () => {
  it('summiert Worker, Effizienz, Idle-Bonus und Prestige', () => {
    // Kassierer 3 = 2/s, Host 1 = 4/s, Unbekannte und Stufe 0 zählen nicht.
    expect(calculateTotalCPS({ cashier: 3, host: 1, security: 0, unbekannt: 5 })).toBe(6);

    const state = makeState({
      workers: { cashier: 3, host: 1 },
      workerEfficiencyLevel: 2,
      idleIncomeLevel: 3,
      prestigePoints: 5,
    });
    expect(calculateBaseCPS(state)).toBeCloseTo(6 * 1.1 + 6);
    expect(calculateCurrentCPS(state)).toBeCloseTo((6 * 1.1 + 6) * 2.75);
  });

  it('prüft die Freischaltung der Worker', () => {
    expect(canUnlockWorker('cashier', {}, 0)).toBe(true);
    expect(canUnlockWorker('host', { cashier: 4 }, 0)).toBe(false);
    expect(canUnlockWorker('host', { cashier: 5 }, 0)).toBe(true);
    expect(canUnlockWorker('manager', {}, 99)).toBe(false);
    expect(canUnlockWorker('manager', {}, 100)).toBe(true);
    expect(canUnlockWorker('unbekannt', {}, 100)).toBe(false);
  });
});

describe('Offline-Ertrag', () => {
  const state = makeState({ workers: { cashier: 3 } }); // 2/s

  it('zahlt die halbe CPS, höchstens für 4 Stunden', () => {
    expect(calculateOfflineEarnings(state, Date.now() - HOUR)).toBe(3600);
    expect(calculateOfflineEarnings(state, Date.now() - 10 * HOUR)).toBe(4 * 3600);
  });

  it('hebt mit der Nachtschicht Deckel und Satz an', () => {
    const upgraded = { ...state, offlineEarningsLevel: 2 };
    expect(calculateOfflineEarnings(upgraded, Date.now() - 10 * HOUR)).toBe(Math.floor(2 * 6 * 3600 * 0.54));
  });

  it('zahlt nichts ohne Zeitstempel oder bei einem Zeitstempel in der Zukunft', () => {
    expect(calculateOfflineEarnings(state, 0)).toBe(0);
    expect(calculateOfflineEarnings(state, Date.now() + HOUR)).toBe(0);
  });
});

describe('useGameLoop', () => {
  it('trägt Nachkommastellen in den nächsten Tick', async () => {
    const { earned, result } = runLoop(makeState({ workers: { cashier: 2 } })); // 1,5/s
    expect(result.current).toEqual({ baseCPS: 1.5, currentCPS: 1.5, prestigeMultiplier: 1 });

    await advance(4000, 1000);
    expect(earned).toEqual([1, 2, 1, 2]);
  });

  it('ruft ohne Einkommen und im inaktiven Zustand nichts auf', async () => {
    const idle = runLoop(makeState());
    const inactive = runLoop(makeState({ workers: { cashier: 3 } }), false);
    await advance(3000, 1000);
    expect(idle.earned).toEqual([]);
    expect(inactive.earned).toEqual([]);
  });

  it('übernimmt neue CPS beim nächsten Tick, ohne das Intervall neu zu starten', async () => {
    const { earned, rerender } = runLoop(makeState({ workers: { cashier: 1 } }));
    await advance(1500, 500);
    rerender({ gameState: makeState({ workers: { cashier: 3 } }), active: true });
    await advance(500, 500);
    expect(earned).toEqual([1, 2]);
  });

  // IST: offen, Entscheidung E5 (Playbook, Befund 16)
  it('zahlt nach einem Zeitsprung (Standby) die volle Zeit zu 100 % ohne Deckel', async () => {
    const { earned } = runLoop(makeState({ workers: { cashier: 3 } })); // 2/s
    vi.setSystemTime(Date.now() + 10 * HOUR);
    await advance(1000, 1000);
    expect(earned).toEqual([2 * (10 * 3600 + 1)]);
  });

  it('räumt das Intervall beim Unmount ab', () => {
    const { unmount } = runLoop(makeState());
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

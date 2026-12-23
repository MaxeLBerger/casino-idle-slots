/**
 * Ist-Verhalten des Spin-Ablaufs. Der GameContext ist durch einen kleinen Speicher
 * ersetzt, damit weder Idle-Einkommen noch Erfolge in die Rechnung eingreifen.
 */
import { act, renderHook } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSlotMachine } from '@/hooks/useSlotMachine';
import { advance, makeState, TODAY, useFixedClock } from '@/test/helpers';
import type { GameState } from '@/types/game.types';

const store = vi.hoisted(() => ({
  state: null as any,
  listeners: new Set<() => void>(),
  saves: 0,
}));

vi.mock('@/contexts/GameContext', () => {
  // Wie im echten Provider bleiben Setter und saveGame referenzstabil; daran hängt der Auto-Spin.
  const subscribe = (listener: () => void) => {
    store.listeners.add(listener);
    return () => store.listeners.delete(listener);
  };
  const setGameState = (update: (prev: unknown) => unknown) => {
    store.state = update(store.state);
    store.listeners.forEach(listener => listener());
  };
  const saveGame = async () => {
    store.saves += 1;
    return true;
  };
  return {
    useGame: () => ({
      gameState: useSyncExternalStore(subscribe, () => store.state),
      setGameState,
      saveGame,
    }),
  };
});

/** Classic: 1100 ms Drehzeit, letzte Walze 440 ms versetzt, 320 ms Landung, 1600 ms Jubel. */
const LANDED = 1860;
const TENSION = 900;
const DONE = LANDED + 1600;

// Würfe je Spin: drei Walzen, Ultra, Jackpot, Diamant.
const CHERRY = 0.1;
const BELL = 0.5;
const SEVEN = 0.8;
const MISS = 0.999;
const LOSS = [CHERRY, BELL, SEVEN, MISS, MISS, MISS];
const PAIR = [CHERRY, BELL, CHERRY, MISS, MISS, MISS];
const TRIPLE = [CHERRY, CHERRY, CHERRY, MISS, MISS, MISS];

function rolls(...values: number[]) {
  const random = vi.spyOn(Math, 'random').mockReturnValue(MISS);
  for (const value of values) random.mockReturnValueOnce(value);
}

const state = (): GameState => store.state;

function setState(patch: Partial<GameState>) {
  act(() => {
    store.state = { ...store.state, ...patch };
    store.listeners.forEach(listener => listener());
  });
}

function setup(overrides: Partial<GameState> = {}) {
  store.state = makeState({ coins: 1000, ...overrides });
  return renderHook(() => useSlotMachine());
}

type View = ReturnType<typeof setup>;

function spin(view: View, bet?: number) {
  act(() => { void view.result.current.spin(bet); });
}

async function spinToEnd(view: View, values: number[], ms = DONE) {
  rolls(...values);
  spin(view);
  await advance(ms);
}

// React zieht beim ersten asynchronen act() selbst einmal Math.random. Das passiert
// hier vorab, damit es keinen der vorbereiteten Würfe verbraucht.
beforeAll(() => act(async () => {}));
beforeEach(() => {
  useFixedClock();
  store.listeners.clear();
  store.saves = 0;
});
afterEach(() => vi.useRealTimers());

describe('einzelner Spin', () => {
  it('zeigt im Ruhezustand pro Walze ein anderes Symbol', () => {
    const view = setup();
    expect(view.result.current.reels.map(r => r.symbol)).toEqual(['cherry', 'bell', 'seven']);
    expect(view.result.current.currentBet).toBe(10);
    expect(view.result.current.betOptions).toEqual([10, 25, 50, 100]);
  });

  it('zieht den Einsatz sofort ab und schreibt den Gewinn erst nach der Landung gut', async () => {
    const view = setup({ dailyChallengeDate: TODAY });
    rolls(...PAIR);
    spin(view, 25);

    expect(state()).toMatchObject({ coins: 975, totalSpins: 1, currentBet: 25 });
    expect(view.result.current.isSpinning).toBe(true);
    expect(view.result.current.reels.every(r => r.phase === 'spin')).toBe(true);

    await advance(LANDED - 1);
    expect(state().coins).toBe(975);
    expect(view.result.current.revealed).toBe(false);
    expect(view.result.current.reels.map(r => r.symbol)).toEqual(['cherry', 'bell', 'cherry']);
    expect(view.result.current.reels.map(r => r.isWinning)).toEqual([true, false, true]);

    await advance(1);
    expect(state()).toMatchObject({
      coins: 980,
      totalWins: 1,
      totalEarnings: 5,
      lifetimeEarnings: 5,
      biggestWin: 5,
      winStreak: 1,
      maxWinStreak: 1,
      lifetimeSpins: 1,
      lifetimeWins: 1,
      lifetimeBiggestWin: 5,
      experience: 12,
      diamonds: 0,
    });
    expect(state().spinHistory[0]).toMatchObject({
      betAmount: 25,
      winAmount: 5,
      isWin: true,
      machineName: 'Classic',
      multiplier: 0.2,
    });
    expect(view.result.current).toMatchObject({ revealed: true, lastWin: 5, lastWinMultiplier: 0.2 });
    expect(store.saves).toBe(0);

    await advance(1600);
    expect(view.result.current.isSpinning).toBe(false);
    expect(view.result.current.reels.every(r => r.phase === 'idle')).toBe(true);
    expect(store.saves).toBe(1);
  });

  it('bricht bei einer Niete die Siegesserie ab', async () => {
    const view = setup({ winStreak: 3, maxWinStreak: 3, spinHistory: [] });
    await spinToEnd(view, LOSS);
    expect(state()).toMatchObject({ coins: 990, winStreak: 0, maxWinStreak: 3, totalWins: 0, experience: 2 });
    expect(view.result.current.lastWin).toBe(0);
  });

  it('dreht die letzte Walze länger, wenn die ersten beiden gleich sind', async () => {
    const view = setup();
    rolls(...TRIPLE);
    spin(view);
    await advance(LANDED + TENSION - 1);
    expect(state().coins).toBe(990);
    expect(view.result.current.reels[2]).toMatchObject({ isTense: true, delayMs: 1340 });
    await advance(1);
    expect(state().coins).toBe(1033);
  });

  it('verkürzt die Abläufe mit dem Walzentempo', async () => {
    const view = setup({ reelSpeedLevel: 10 }); // Faktor 0,5
    rolls(...PAIR);
    spin(view);
    await advance(550 + 220 + 320);
    expect(state().coins).toBe(992);
  });

  it.each([
    ['Jackpot', [CHERRY, BELL, SEVEN, 0.5, 0.0001, MISS], 1800, 'wild', 'jackpot'],
    ['Ultra-Jackpot', [CHERRY, BELL, SEVEN, 0, MISS, MISS], 4200, 'ultra', 'ultra'],
  ])('zahlt den %s unabhängig von den Walzen und zählt ihn', async (_name, values, win, symbol, tier) => {
    const view = setup();
    await spinToEnd(view, values as number[], LANDED + TENSION);
    expect(state().coins).toBe(990 + (win as number));
    expect(state().achievementProgress.jackpotsHit).toBe(1);
    expect(view.result.current.lastWinTier).toBe(tier);
    expect(view.result.current.reels.map(r => r.symbol)).toEqual([symbol, symbol, symbol]);
  });

  it('findet mit einem niedrigen Wurf einen Diamanten', async () => {
    const view = setup();
    await spinToEnd(view, [CHERRY, BELL, SEVEN, MISS, MISS, 0.0049]);
    expect(state().diamonds).toBe(1);
  });

  // IST: wird in Schritt 10 geändert
  it('zählt den ersten Spin eines neuen Tages nicht für die Tagesaufgabe', async () => {
    const view = setup({ dailyChallengeDate: '' });
    await spinToEnd(view, PAIR); // 14.12.2026: "10 Gewinne"
    expect(state()).toMatchObject({ dailyChallengeDate: TODAY, dailyChallengeProgress: 0 });
    await spinToEnd(view, PAIR);
    expect(state().dailyChallengeProgress).toBe(1);
  });

  it('ignoriert einen zweiten Aufruf während eines Spins', async () => {
    const view = setup();
    rolls(...LOSS);
    spin(view);
    spin(view);
    await advance(DONE);
    expect(state()).toMatchObject({ coins: 990, totalSpins: 1 });
  });

  it('dreht ohne ausreichendes Guthaben nicht', () => {
    const view = setup({ coins: 9 });
    spin(view);
    expect(state()).toMatchObject({ coins: 9, totalSpins: 0 });
    expect(view.result.current.isSpinning).toBe(false);
  });

  it('nimmt bei einem unbekannten Einsatz den kleinsten', () => {
    const view = setup({ currentBet: 999 });
    expect(view.result.current.currentBet).toBe(10);
    rolls(...LOSS);
    spin(view, 33);
    expect(state().coins).toBe(990);
  });

  // IST: wird in Schritt 09 geändert
  it('zeigt nach dem Automatenwechsel die Symbole des alten Automaten', async () => {
    const view = setup();
    setState({ currentSlotMachine: 1 });
    await advance(1);
    expect(view.result.current.betOptions).toEqual([50, 100, 250, 500]);
    expect(view.result.current.reels.map(r => r.symbol)).toEqual(['cherry', 'bell', 'seven']);
  });
});

describe('Auto-Spin', () => {
  const preferences = (autoSpinEnabled: boolean, autoSpinBatchSize = 3) => ({
    ...makeState().preferences,
    autoSpinEnabled,
    autoSpinBatchSize,
  });
  const ROUND = DONE + 250;

  it('dreht genau eine Serie und schaltet sich dann ab', async () => {
    rolls();
    setup({ preferences: preferences(true) });
    await advance(3 * (ROUND + TENSION));
    expect(state().totalSpins).toBe(3);
    expect(state().preferences.autoSpinEnabled).toBe(false);
    await advance(ROUND);
    expect(state().totalSpins).toBe(3);
  });

  it('endet, wenn das Guthaben nicht mehr reicht', async () => {
    vi.spyOn(Math, 'random').mockImplementation(sequence(LOSS));
    setup({ coins: 25, preferences: preferences(true, 10) });
    await advance(4 * ROUND);
    expect(state()).toMatchObject({ coins: 5, totalSpins: 2 });
    expect(state().preferences.autoSpinEnabled).toBe(false);
  });

  it('bricht nach dem laufenden Spin ab, wenn man ihn ausschaltet', async () => {
    rolls();
    setup({ preferences: preferences(true, 10) });
    await advance(1000);
    setState({ preferences: preferences(false, 10) });
    await advance(3 * (ROUND + TENSION));
    expect(state().totalSpins).toBe(1);
  });

  it('läuft bei Änderungen am Guthaben unverändert weiter', async () => {
    vi.spyOn(Math, 'random').mockImplementation(sequence(LOSS));
    setup({ preferences: preferences(true) });
    for (let second = 0; second < 12; second++) {
      setState({ coins: state().coins + 1 });
      await advance(1000);
    }
    expect(state().totalSpins).toBe(3);
  });

  // IST: wird in Schritt 09 geändert
  it('startet nach einem Remount mit gespeichertem Schalter ungefragt wieder', async () => {
    rolls();
    const view = setup({ preferences: preferences(true, 10) });
    await advance(1000);
    view.unmount();
    await advance(ROUND + TENSION);
    expect(state().preferences.autoSpinEnabled).toBe(true);
    const before = state().totalSpins;

    renderHook(() => useSlotMachine());
    await advance(100);
    expect(state().totalSpins).toBe(before + 1);
  });

  // IST: wird in Schritt 09 geändert
  it('verbraucht Runden leer, während noch ein manueller Spin läuft', async () => {
    rolls();
    const view = setup({ preferences: preferences(false) });
    spin(view);
    setState({ preferences: preferences(true) });
    await advance(3 * 250);
    expect(state().totalSpins).toBe(1);
    expect(state().preferences.autoSpinEnabled).toBe(false);
  });
});

/** Wiederholt die Würfe eines Spins endlos. */
function sequence(values: number[]) {
  let index = 0;
  return () => values[index++ % values.length];
}

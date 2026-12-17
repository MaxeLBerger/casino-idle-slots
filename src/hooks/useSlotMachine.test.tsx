/**
 * Ist-Verhalten des Spin-Ablaufs. Der GameContext ist durch einen kleinen Speicher
 * ersetzt, damit weder Idle-Einkommen noch Erfolge in die Rechnung eingreifen.
 */
import { act, renderHook } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { SLOT_SYMBOL_ASSETS, type SlotSymbolId } from '@/constants/asset.constants';
import { SLOT_MACHINE_CONFIGS } from '@/constants/slot.constants';
import { useSlotMachine } from '@/hooks/useSlotMachine';
import { getDailyChallenge } from '@/lib/progression';
import { whenNoPendingAction } from '@/lib/storage/pending-actions';
import * as sounds from '@/lib/sounds';
import { advance, makeState, TODAY, useFixedClock } from '@/test/helpers';
import type { GameState } from '@/types/game.types';

const store = vi.hoisted(() => ({
  state: null as unknown as GameState,
  listeners: new Set<() => void>(),
  saves: 0,
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));
vi.mock('@/lib/sounds', () => ({
  playSpinSound: vi.fn(),
  playSmallWinSound: vi.fn(),
  playBigWinSound: vi.fn(),
  playMegaWinSound: vi.fn(),
  playJackpotSound: vi.fn(),
  playAchievementSound: vi.fn(),
  vibrate: vi.fn(),
}));

vi.mock('@/contexts/GameContext', () => {
  // Wie im echten Provider bleiben Setter und saveGame referenzstabil; daran hängt der Auto-Spin.
  const subscribe = (listener: () => void) => {
    store.listeners.add(listener);
    return () => store.listeners.delete(listener);
  };
  const setGameState = (update: (prev: GameState) => GameState) => {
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
  vi.clearAllMocks();
  useFixedClock();
  store.listeners.clear();
  store.saves = 0;
});
afterEach(() => vi.useRealTimers());

describe('einzelner Spin', () => {
  it('meldet den Spin als laufend, bis der Gewinn im Stand ist (für die Tab-Übergabe)', async () => {
    const view = setup({ dailyChallengeDate: TODAY });
    rolls(...PAIR);
    spin(view, 25);
    let idleCoins: number | null = null;
    void whenNoPendingAction(60_000).then(() => { idleCoins = state().coins; });

    await advance(LANDED - 1);
    expect(idleCoins).toBeNull();
    await advance(1);
    expect(idleCoins).toBe(980);
  });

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
    await spinToEnd(view, values, LANDED + TENSION);
    expect(state().coins).toBe(990 + win);
    expect(state().achievementProgress.jackpotsHit).toBe(1);
    expect(view.result.current.lastWinTier).toBe(tier);
    expect(view.result.current.reels.map(r => r.symbol)).toEqual([symbol, symbol, symbol]);
  });

  it('findet mit einem niedrigen Wurf einen Diamanten und meldet ihn mit Klang', async () => {
    const view = setup();
    await spinToEnd(view, [CHERRY, BELL, SEVEN, MISS, MISS, 0.0049]);
    expect(state().diamonds).toBe(1);
    expect(toast.success).toHaveBeenCalledExactlyOnceWith(
      'Diamant gefunden!',
      expect.objectContaining({ description: '+1 Diamant' }),
    );
    expect(sounds.playAchievementSound).toHaveBeenCalledOnce();
  });

  it('meldet ohne Fund keinen Diamanten', async () => {
    const view = setup();
    await spinToEnd(view, LOSS);
    expect(toast.success).not.toHaveBeenCalled();
    expect(sounds.playAchievementSound).not.toHaveBeenCalled();
  });

  it.each([
    [null, 3, 'playSmallWinSound'],
    ['small', 6, 'playSmallWinSound'],
    ['big', 25, 'playBigWinSound'],
    ['mega', 60, 'playMegaWinSound'],
    ['jackpot', 180, 'playJackpotSound'],
    ['ultra', 420, 'playJackpotSound'],
  ] as const)('spielt zur Stufe %s den passenden Klang', async (tier, multiplier, sound) => {
    const view = setup();
    const profile = SLOT_MACHINE_CONFIGS[0].payoutProfile;
    const original = profile.paytable.cherry ?? {};
    // Nur für diesen Test: ein Dreier mit dem Vielfachen der gesuchten Stufe.
    profile.paytable.cherry = { 3: multiplier };
    try {
      await spinToEnd(view, TRIPLE, LANDED + TENSION);
    } finally {
      profile.paytable.cherry = original;
    }
    expect(view.result.current.lastWinTier).toBe(tier);
    const wins = ['playSmallWinSound', 'playBigWinSound', 'playMegaWinSound', 'playJackpotSound'] as const;
    for (const name of wins) expect(sounds[name]).toHaveBeenCalledTimes(name === sound ? 1 : 0);
  });

  it('zählt schon den ersten Spin eines neuen Tages für die Tagesaufgabe', async () => {
    const view = setup({ dailyChallengeDate: '', lifetimeSpins: 100, lifetimeWins: 40, lifetimeEarnings: 900 });
    await spinToEnd(view, PAIR); // Einsatz 10, Gewinn 2
    expect(state()).toMatchObject({
      dailyChallengeDate: TODAY,
      dailyChallengeBaseline: { spins: 100, wins: 40, earnings: 900 },
    });
    const counted = { spins: 1, wins: 1, earnings: 2, bigWin: 2 };
    expect(state().dailyChallengeProgress).toBe(counted[getDailyChallenge(state()).type]);
  });

  it('meldet Symbol und Anzahl des Gewinns für die Gewinnzeile', async () => {
    const view = setup();
    await spinToEnd(view, TRIPLE, DONE + TENSION);
    expect(view.result.current).toMatchObject({ lastWinSymbol: 'cherry', lastWinMatched: 3 });

    await spinToEnd(view, PAIR);
    expect(view.result.current).toMatchObject({ lastWinSymbol: 'cherry', lastWinMatched: 2 });

    await spinToEnd(view, LOSS);
    expect(view.result.current).toMatchObject({ lastWin: 0, lastWinSymbol: null, lastWinMatched: 0 });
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

  it.each(SLOT_MACHINE_CONFIGS.map((config, index) => [config.name, index] as const))(
    'zeigt auf %s vor dem ersten Spin nur Symbole mit Bild',
    async (_name, index) => {
      const config = SLOT_MACHINE_CONFIGS[index] ?? SLOT_MACHINE_CONFIGS[0];
      const expectImages = (view: View) => {
        expect(view.result.current.reels).toHaveLength(config.reels);
        for (const { symbol } of view.result.current.reels) {
          expect(config.symbols).toContain(symbol);
          expect(SLOT_SYMBOL_ASSETS[config.tier][symbol as SlotSymbolId]).toBeTruthy();
        }
      };
      // Direkt geöffnet (schon vor dem ersten Timer) und per Wechsel von einem anderen Automaten.
      const direct = setup({ currentSlotMachine: index });
      expectImages(direct);
      direct.unmount();

      const switched = setup({ currentSlotMachine: (index + 1) % SLOT_MACHINE_CONFIGS.length });
      setState({ currentSlotMachine: index });
      await advance(1);
      expectImages(switched);
    },
  );
});

describe('Auto-Spin', () => {
  const preferences = (autoSpinBatchSize: number) => ({ ...makeState().preferences, autoSpinBatchSize });
  const ROUND = DONE + 250;

  const toggle = (view: View, enabled: boolean) => act(() => view.result.current.setAutoSpin(enabled));

  function start(overrides: Partial<GameState> = {}, batchSize = 3) {
    const view = setup({ preferences: preferences(batchSize), ...overrides });
    toggle(view, true);
    return view;
  }

  it('ist beim Öffnen aus', async () => {
    const view = setup({ preferences: { ...preferences(3), autoSpinEnabled: true } as GameState['preferences'] });
    await advance(ROUND);
    expect(view.result.current.autoSpin).toBe(false);
    expect(state().totalSpins).toBe(0);
  });

  it('dreht genau eine Serie und schaltet sich dann ab', async () => {
    rolls();
    const view = start();
    await advance(3 * (ROUND + TENSION));
    expect(state().totalSpins).toBe(3);
    expect(view.result.current.autoSpin).toBe(false);
    await advance(ROUND);
    expect(state().totalSpins).toBe(3);
  });

  it('endet, wenn das Guthaben nicht mehr reicht', async () => {
    vi.spyOn(Math, 'random').mockImplementation(sequence(LOSS));
    const view = start({ coins: 25 }, 10);
    await advance(4 * ROUND);
    expect(state()).toMatchObject({ coins: 5, totalSpins: 2 });
    expect(view.result.current.autoSpin).toBe(false);
  });

  it('bricht nach dem laufenden Spin ab, wenn man ihn ausschaltet', async () => {
    rolls();
    const view = start({}, 10);
    await advance(1000);
    toggle(view, false);
    await advance(3 * (ROUND + TENSION));
    expect(state().totalSpins).toBe(1);
  });

  it('läuft bei Änderungen am Guthaben unverändert weiter', async () => {
    vi.spyOn(Math, 'random').mockImplementation(sequence(LOSS));
    start();
    for (let second = 0; second < 12; second++) {
      setState({ coins: state().coins + 1 });
      await advance(1000);
    }
    expect(state().totalSpins).toBe(3);
  });

  it('startet nach Verlassen und Zurückkehren keinen Spin', async () => {
    rolls();
    const view = start({}, 10);
    await advance(1000);
    view.unmount();
    await advance(ROUND + TENSION);
    const before = state().totalSpins;

    const back = renderHook(() => useSlotMachine());
    await advance(ROUND);
    expect(back.result.current.autoSpin).toBe(false);
    expect(state().totalSpins).toBe(before);
  });

  it('wartet auf einen laufenden manuellen Spin, ohne Runden zu verbrauchen', async () => {
    vi.spyOn(Math, 'random').mockImplementation(sequence(LOSS));
    const view = setup({ preferences: preferences(3) });
    spin(view);
    toggle(view, true);
    await advance(3 * 250);
    expect(state().totalSpins).toBe(1);
    expect(view.result.current.autoSpin).toBe(true);
    await advance(4 * ROUND);
    expect(state().totalSpins).toBe(4);
    expect(view.result.current.autoSpin).toBe(false);
  });
});

/** Wiederholt die Würfe eines Spins endlos. */
function sequence(values: number[]) {
  let index = 0;
  return () => values[index++ % values.length] ?? MISS;
}

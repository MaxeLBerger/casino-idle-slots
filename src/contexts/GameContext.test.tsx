/** Ist-Verhalten des GameProvider mit echter Persistenz im Demo-Modus. */
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { GameProvider, useGame } from '@/contexts/GameContext';
import { DEFAULT_GAME_STATE } from '@/constants/game.constants';
import { ACHIEVEMENTS } from '@/lib/achievements';
import { advance, flush, readSave, STORAGE_KEY, TODAY, useFixedClock, writeSave } from '@/test/helpers';
import type { GameState } from '@/types/game.types';

vi.mock('@/lib/supabase', () => ({ isDemoMode: true, supabase: null, hasBackendFeatures: false }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() } }));

type ErrorToast = {
  id: string;
  duration: number;
  dismissible: boolean;
  description?: string;
  action: { label: string; onClick: (event: { preventDefault: () => void }) => void };
};

const HOUR = 3_600_000;
/** Alle Erfolge schon erreicht: so verfälschen ihre Prämien die Rechnungen nicht. */
const ALL_DONE = ACHIEVEMENTS.map(a => a.id);

async function start(save?: Partial<GameState>, awayMs = 0) {
  if (save) writeSave({ unlockedAchievements: ALL_DONE, ...save }, Date.now() - awayMs);
  const wrapper = ({ children }: { children: ReactNode }) => <GameProvider>{children}</GameProvider>;
  const view = renderHook(() => useGame(), { wrapper });
  await flush();
  return {
    game: () => view.result.current,
    state: () => view.result.current.gameState,
  };
}

/** Führt eine Aktion in act aus und gibt ihren Rückgabewert zurück. */
function run<T>(action: () => T): T {
  let result!: T;
  act(() => { result = action(); });
  return result;
}

beforeEach(() => {
  useFixedClock();
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
  vi.mocked(toast.dismiss).mockClear();
});
afterEach(() => vi.useRealTimers());

describe('Sitzungsstart', () => {
  it('startet ohne Stand mit den Standardwerten, Login-Serie 1 und heutiger Tagesaufgabe', async () => {
    const { game, state } = await start();
    expect(game().isLoading).toBe(false);
    expect(game().userId).toBe('demo-user');
    expect(game().offlineEarnings).toBeNull();
    expect(state()).toMatchObject({
      coins: DEFAULT_GAME_STATE.coins,
      loginStreak: 1,
      lastLoginDate: TODAY,
      dailyChallengeDate: TODAY,
      lastTimestamp: Date.now(),
    });
  });

  it('schreibt den Offline-Ertrag gut und zeigt ihn an', async () => {
    const { game, state } = await start(
      { coins: 100, workers: { cashier: 1 }, lastLoginDate: '2026-12-13', loginStreak: 2 },
      HOUR,
    );
    expect(game().offlineEarnings).toBe(1800);
    expect(state()).toMatchObject({
      coins: 1900,
      totalEarnings: 1800,
      lifetimeEarnings: 1800,
      loginStreak: 3,
    });
    act(() => game().dismissOfflineEarnings());
    expect(game().offlineEarnings).toBeNull();
  });

  it('schreibt kurze Abwesenheiten still gut, ohne "Willkommen zurück"', async () => {
    const { game, state } = await start({ coins: 100, workers: { cashier: 1 } }, 10_000);
    expect(game().offlineEarnings).toBeNull();
    expect(state()).toMatchObject({ coins: 105, totalEarnings: 5, lifetimeEarnings: 5 });
  });

  it('zeigt "Willkommen zurück" ab genau 5 Minuten Abwesenheit', async () => {
    const below = await start({ workers: { cashier: 1 } }, 5 * 60_000 - 1000);
    expect(below.game().offlineEarnings).toBeNull();

    localStorage.clear();
    const from = await start({ workers: { cashier: 1 } }, 5 * 60_000);
    expect(from.game().offlineEarnings).toBe(150);
  });

  it('behält Offline-Ertrag, Serie und Tageswechsel, wenn beim Laden ein Erfolg freigeschaltet wird', async () => {
    const { game, state } = await start(
      { coins: 100, workers: { cashier: 1 }, lifetimeSpins: 1, unlockedAchievements: [] },
      HOUR,
    );
    expect(game().offlineEarnings).toBe(1800);
    expect(state().unlockedAchievements).toEqual(['first-spin']);
    expect(state().coins).toBe(100 + 1800 + 50);
    expect(state().lastLoginDate).toBe(TODAY);
    expect(state().dailyChallengeDate).toBe(TODAY);
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('meldet auch Erfolge, die erst durch den Sitzungsstart erreicht werden', async () => {
    const { state } = await start({
      loginStreak: 6,
      lastLoginDate: '2026-12-13',
      unlockedAchievements: [],
    });
    expect(state().loginStreak).toBe(7);
    expect(state().unlockedAchievements).toEqual(['dedicated-player']);
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('lässt einen defekten Stand beim Sitzungsstart unangetastet', async () => {
    localStorage.setItem('casino-idle-slots:v1', '{kaputt');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await start();
    expect(localStorage.getItem('casino-idle-slots:v1')).toBe('{kaputt');
    expect(localStorage.getItem('casino-idle-slots:v1:corrupt')).toBe('{kaputt');
  });
});

describe('Erfolge', () => {
  it('schaltet erreichte Erfolge frei, zahlt Prämien und meldet sie', async () => {
    const { state } = await start({ coins: 0, totalUpgrades: 1, unlockedAchievements: [] });
    expect(state()).toMatchObject({
      unlockedAchievements: ['upgrade-beginner'],
      coins: 100,
      diamonds: 5,
      experience: 50,
    });
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith('Erfolg: Upgrade-Neuling', expect.objectContaining({
      description: 'Kauf dein erstes Upgrade · +100 Coins',
    }));
  });

  it('bündelt mehrere Erfolge zu einer Meldung', async () => {
    await start({ totalUpgrades: 1, lifetimeSpins: 1, unlockedAchievements: [] });
    expect(toast.success).toHaveBeenNthCalledWith(1, '2 Erfolge freigeschaltet', expect.objectContaining({
      id: 'game-notice-1',
      description: 'Erfolg: Erster Spin · +50 Coins\nErfolg: Upgrade-Neuling · +100 Coins',
    }));
    // Der Level-Up aus den Erfolgs-XP ergänzt dieselbe Meldung.
    expect(toast.success).toHaveBeenNthCalledWith(2, '3 Neuigkeiten', expect.objectContaining({ id: 'game-notice-1' }));
    expect(toast.success).toHaveBeenCalledTimes(2);
  });

  it('hält Meldungen zurück, solange der Hinweis zum unlesbaren Stand steht', async () => {
    localStorage.setItem(STORAGE_KEY, '{kaputt');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { game } = await start();
    act(() => game().setGameState(prev => ({ ...prev, level: 3 })));
    expect(toast.success).not.toHaveBeenCalled();

    const [, options] = vi.mocked(toast.error).mock.calls[0] as unknown as [string, ErrorToast];
    act(() => options.action.onClick({ preventDefault: () => {} }));
    expect(toast.success).toHaveBeenCalledWith('Level 3 erreicht!', expect.objectContaining({ description: expect.any(String) as string }));
  });
});

describe('Passives Einkommen', () => {
  it('erhöht Coins und beide Einnahmezähler jede Sekunde', async () => {
    const { game, state } = await start({ coins: 0, workers: { cashier: 3 } });
    expect(game().currentCPS).toBe(2);
    await advance(3000, 1000);
    expect(state()).toMatchObject({ coins: 6, totalEarnings: 6, lifetimeEarnings: 6 });
  });
});

describe('Worker', () => {
  it('stellt ein und befördert zu den Kosten aus der Konfiguration', async () => {
    const { game, state } = await start({ coins: 200 });

    run(() => game().hireWorker('cashier'));
    expect(state().coins).toBe(150);
    expect(state().workers).toEqual({ cashier: 1 });

    run(() => game().upgradeWorker('cashier'));
    expect(state().coins).toBe(150 - 57);
    expect(state().workers).toEqual({ cashier: 2 });
  });

  it('lehnt doppelt, gesperrt, unbezahlbar, nicht eingestellt und Höchststufe ab', async () => {
    const { game, state } = await start({ coins: 10, workers: { cashier: 100 } });
    const before = state();

    expect(run(() => game().hireWorker('cashier'))).toBe(false);
    expect(run(() => game().hireWorker('security'))).toBe(false);
    expect(run(() => game().upgradeWorker('cashier'))).toBe(false);
    expect(run(() => game().upgradeWorker('host'))).toBe(false);
    expect(state().workers).toEqual(before.workers);
    expect(state().coins).toBe(10);
  });

  it('lehnt Einstellen und Befördern ohne Guthaben ab', async () => {
    const { game, state } = await start({ coins: 10, workers: { cashier: 5 } });
    expect(run(() => game().hireWorker('host'))).toBe(false);
    expect(run(() => game().upgradeWorker('cashier'))).toBe(false);
    expect(state().coins).toBe(10);
  });

  it('meldet jeden gelungenen Kauf mit true', async () => {
    const { game, state } = await start({ coins: 1000 });
    const first = run(() => game().hireWorker('cashier'));
    const second = run(() => game().upgradeWorker('cashier'));
    const third = run(() => game().upgradeWorker('cashier'));
    expect(state().workers.cashier).toBe(3);
    expect([first, second, third]).toEqual([true, true, true]);
  });

  it('rechnet zwei Käufe vor dem nächsten Rendern nacheinander', async () => {
    const { game, state } = await start({ coins: 50 });
    const results = run(() => [game().hireWorker('cashier'), game().hireWorker('cashier')]);
    expect(results).toEqual([true, false]);
    expect(state()).toMatchObject({ coins: 0, workers: { cashier: 1 } });
  });
});

describe('Upgrades', () => {
  it('bucht Kosten, Stufe und XP', async () => {
    const { game, state } = await start({ coins: 1000 });
    run(() => game().buyUpgrade('idleIncome'));
    expect(state()).toMatchObject({
      coins: 850,
      idleIncomeLevel: 1,
      idleIncomePerSecond: 2,
      totalUpgrades: 1,
      experience: 5,
    });
  });

  it('liefert bei zweimal Kaufen zweimal true', async () => {
    const { game, state } = await start({ coins: 1000 });
    expect(run(() => game().buyUpgrade('idleIncome'))).toBe(true);
    expect(run(() => game().buyUpgrade('idleIncome'))).toBe(true);
    expect(state()).toMatchObject({ idleIncomeLevel: 2, totalUpgrades: 2 });
  });

  it('lässt den Stand bei zu wenig Coins unverändert', async () => {
    const { game, state } = await start({ coins: 100 });
    expect(run(() => game().buyUpgrade('idleIncome'))).toBe(false);
    expect(state()).toMatchObject({ coins: 100, idleIncomeLevel: 0, experience: 0 });
  });
});

describe('Prestige', () => {
  it('setzt den Lauf zurück, vergibt Punkte und XP und meldet es', async () => {
    const { game, state } = await start({
      coins: 50_000,
      totalEarnings: 25_000,
      lifetimeEarnings: 25_000,
      workers: { cashier: 4 },
    });
    expect(game().canPrestige).toBe(true);
    expect(game().prestigeReward).toBe(2);

    expect(run(() => game().handlePrestige())).toBe(true);
    expect(toast.success).toHaveBeenCalledWith('Prestige!', expect.anything());
    expect(state()).toMatchObject({
      coins: 1200,
      totalEarnings: 0,
      lifetimeEarnings: 25_000,
      prestigePoints: 2,
      prestigeLevel: 1,
      workers: {},
      experience: 100,
      level: 2,
    });
  });

  it('tut unter der Mindest-Einnahme nichts', async () => {
    const { game, state } = await start({ coins: 5000, totalEarnings: 9999 });
    expect(game().canPrestige).toBe(false);
    expect(game().prestigeReward).toBe(0);
    expect(run(() => game().handlePrestige())).toBe(false);
    expect(state()).toMatchObject({ coins: 5000, prestigeLevel: 0 });
  });
});

describe('Tagesaufgabe und Neustart', () => {
  it('zahlt die Belohnung genau einmal', async () => {
    const { game, state } = await start({
      coins: 0,
      dailyChallengeDate: TODAY,
      dailyChallengeCompleted: true,
    });
    expect(run(() => game().claimDailyReward())).toBe(true);
    // Der 14.12.2026 ist eine "10 Gewinne"-Aufgabe mit 1500 Coins.
    expect(state()).toMatchObject({ coins: 1500, diamonds: 10, experience: 50, dailyChallengeClaimed: true });
    expect(toast.success).toHaveBeenCalledWith('Tagesaufgabe abgeschlossen!', expect.objectContaining({
      description: '+1.500 Coins · +10 Diamanten',
    }));

    expect(run(() => game().claimDailyReward())).toBe(false);
    expect(state().coins).toBe(1500);
  });

  it('resetGame setzt den Stand zurück und schließt den Offline-Dialog', async () => {
    const { game, state } = await start({ coins: 9999, workers: { cashier: 1 } }, HOUR);
    act(() => game().resetGame());
    expect(state().coins).toBe(DEFAULT_GAME_STATE.coins);
    expect(state().workers).toEqual({});
    expect(game().offlineEarnings).toBeNull();
  });

  it('resetGame beginnt sofort Login-Serie und Tagesaufgabe, nicht erst nach dem Neuladen', async () => {
    const { game, state } = await start({ loginStreak: 5, lastLoginDate: '2026-12-13', lifetimeSpins: 80 });
    act(() => game().resetGame());
    expect(state()).toMatchObject({
      loginStreak: 1,
      lastLoginDate: TODAY,
      dailyChallengeDate: TODAY,
      dailyChallengeProgress: 0,
      dailyChallengeBaseline: { spins: 0, wins: 0, earnings: 0 },
    });
  });

  it('wechselt die Tagesaufgabe im laufenden Tab nach Mitternacht', async () => {
    const { state } = await start({ lifetimeSpins: 80 });
    act(() => { vi.setSystemTime(new Date(2026, 11, 14, 23, 59, 58)); });
    await advance(500, 500);
    const before = state().dailyChallengeDate;
    await advance(4000, 1000);
    expect(before).toBe(TODAY);
    expect(state()).toMatchObject({
      dailyChallengeDate: '2026-12-15',
      dailyChallengeProgress: 0,
      dailyChallengeBaseline: { spins: 80, wins: 0, earnings: 0 },
    });
  });

  it('saveGame schreibt den aktuellen Stand', async () => {
    const { game } = await start({ coins: 5 });
    await act(() => game().saveGame());
    expect(readSave()?.state.coins).toBe(5);
  });

  it('useGame ohne Provider wirft', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useGame())).toThrow('useGame must be used within a GameProvider');
  });
});

describe('Hinweise zum Spielstand', () => {
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });

  it('meldet einen unlesbaren Stand und speichert erst nach "Neu anfangen"', async () => {
    localStorage.setItem(STORAGE_KEY, '{kaputt');
    const { state } = await start();
    expect(state().coins).toBe(DEFAULT_GAME_STATE.coins);
    expect(toast.error).toHaveBeenCalledTimes(1);
    const [title, options] = vi.mocked(toast.error).mock.calls[0] as unknown as [string, ErrorToast];
    expect(title).toBe('Spielstand konnte nicht gelesen werden');
    expect(options).toMatchObject({ duration: Infinity, dismissible: false, action: { label: 'Neu anfangen' } });

    await advance(35_000, 1000);
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{kaputt');

    const event = { preventDefault: vi.fn() };
    act(() => options.action.onClick(event));
    expect(event.preventDefault).toHaveBeenCalled();
    expect(toast.dismiss).toHaveBeenCalledWith(options.id);
    expect(readSave()?.state.loginStreak).toBe(1);
    expect(toast.success).toHaveBeenCalledWith('Neuer Spielstand wird ab jetzt gespeichert.');
  });

  it('meldet ein gescheitertes "Neu anfangen" mit Hinweis zum Neuladen und lässt den Hinweis stehen', async () => {
    localStorage.setItem(STORAGE_KEY, '{kaputt');
    await start();
    const [, options] = vi.mocked(toast.error).mock.calls[0] as unknown as [string, ErrorToast];
    // Ein anderer Tab hat den Hauptschlüssel inzwischen verändert.
    localStorage.setItem(STORAGE_KEY, '{anders');

    const event = { preventDefault: vi.fn() };
    act(() => options.action.onClick(event));
    expect(event.preventDefault).toHaveBeenCalled();
    expect(toast.dismiss).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalledWith('Neuer Spielstand wird ab jetzt gespeichert.');
    const [title, failure] = vi.mocked(toast.error).mock.calls[vi.mocked(toast.error).mock.calls.length - 1] as unknown as [string, ErrorToast];
    expect(title).toBe('Neu anfangen nicht möglich');
    expect(failure).toMatchObject({
      id: options.id,
      duration: Infinity,
      dismissible: false,
      description: expect.stringContaining('lade die Seite neu') as unknown,
      action: { label: 'Neu laden' },
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{anders');
  });

  it('macht auch die Hinweise ohne Neuanfang nicht wegwischbar', async () => {
    localStorage.setItem('casino-idle-slots:v1:corrupt', 'a');
    localStorage.setItem('casino-idle-slots:v1:corrupt:2', 'b');
    localStorage.setItem('casino-idle-slots:v1:corrupt:3', 'c');
    localStorage.setItem(STORAGE_KEY, '{kaputt');
    await start();
    const [, options] = vi.mocked(toast.error).mock.calls[0] as unknown as [string, ErrorToast];
    expect(options).toMatchObject({ duration: Infinity, dismissible: false, action: { label: 'Neu laden' } });
  });

  it('meldet einen Stand aus einer neueren Version, ohne ihn anzutasten', async () => {
    const raw = JSON.stringify({ version: 99, savedAt: 1, state: { coins: 5 } });
    localStorage.setItem(STORAGE_KEY, raw);
    await start();
    const [title, options] = vi.mocked(toast.error).mock.calls[0] as unknown as [string, ErrorToast];
    expect(title).toBe('Spielstand stammt aus einer neueren Version');
    expect(options).toMatchObject({ duration: Infinity, dismissible: false, action: { label: 'Neu laden' } });
    await advance(35_000, 1000);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  });

  it('meldet einen vollen Speicher einmal statt bei jedem Speichern', async () => {
    const { game } = await start({ coins: 5 });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('voll', 'QuotaExceededError');
    });
    await act(() => game().saveGame());
    await act(() => game().saveGame());
    await advance(35_000, 1000);
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith('Speichern fehlgeschlagen', expect.objectContaining({
      description: expect.stringContaining('Browser-Speicher ist voll') as unknown,
    }));
  });

  it('zeigt bei einem gesunden Stand keinen Hinweis', async () => {
    await start({ coins: 5 });
    await advance(35_000, 1000);
    expect(toast.error).not.toHaveBeenCalled();
  });
});

describe('Level-Up', () => {
  const levelToasts = () =>
    vi.mocked(toast.success).mock.calls
      .filter(([title]) => typeof title === 'string' && title.startsWith('Level '))
      .map(([title, options]) => [title, { description: options?.description }]);

  it('meldet beim Laden eines hohen Levels nichts', async () => {
    await start({ level: 12, experience: 5000 });
    expect(levelToasts()).toEqual([]);
  });

  it('meldet jeden Level-Up mit den Diamanten, egal woher die XP kommen', async () => {
    // 99 von 100 XP: der Upgrade-Kauf hebt auf Level 2.
    const { game } = await start({ coins: 1_000_000, experience: 99 });
    run(() => game().buyUpgrade('spinPower'));
    expect(levelToasts()).toEqual([['Level 2 erreicht!', { description: '+2 Diamanten' }]]);
  });

  it('fasst mehrere Level in einem Schritt zusammen', async () => {
    const { game } = await start();
    act(() => game().setGameState(prev => ({ ...prev, level: 5 })));
    expect(levelToasts()).toEqual([['Level 5 erreicht!', { description: '+16 Diamanten' }]]);
  });

  it('meldet nach "Neues Spiel" nichts und zählt danach wieder ab Level 1', async () => {
    const { game } = await start({ level: 12 });
    act(() => game().resetGame());
    expect(levelToasts()).toEqual([]);
    act(() => game().setGameState(prev => ({ ...prev, level: 2 })));
    expect(levelToasts()).toEqual([['Level 2 erreicht!', { description: '+2 Diamanten' }]]);
  });
});

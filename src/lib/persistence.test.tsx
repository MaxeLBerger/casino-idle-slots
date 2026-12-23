/** Ist-Verhalten der Persistenz im Demo-Modus (localStorage). */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSupabaseGameState } from '@/lib/persistence';
import { DEFAULT_GAME_STATE } from '@/constants/game.constants';
import { BROKEN_JSON, FULL_STATE, LEGACY_WORKER_ARRAY_STATE } from '@/test/fixtures/saves';
import { advance, flush, readSave, STORAGE_KEY, useFixedClock, writeSave } from '@/test/helpers';
import type { GameState } from '@/types/game.types';

vi.mock('@/lib/supabase', () => ({ isDemoMode: true, supabase: null, hasBackendFeatures: false }));

async function mount() {
  const view = renderHook(() => useSupabaseGameState<GameState>(DEFAULT_GAME_STATE));
  await flush();
  const hook = () => {
    const [value, setValue, deleteValue, isLoading, userId, saveImmediately, lastSaveTime, lastSeenAt] =
      view.result.current;
    return { value, setValue, deleteValue, isLoading, userId, saveImmediately, lastSaveTime, lastSeenAt };
  };
  return { hook, unmount: view.unmount };
}

const setCoins = (hook: Awaited<ReturnType<typeof mount>>['hook'], coins: number) =>
  act(() => hook().setValue(prev => ({ ...prev, coins })));

beforeEach(() => {
  useFixedClock();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.useRealTimers());

describe('Laden', () => {
  it('startet ohne Stand mit den Standardwerten', async () => {
    const { hook } = await mount();
    expect(hook().isLoading).toBe(false);
    expect(hook().userId).toBe('demo-user');
    expect(hook().value).toBe(DEFAULT_GAME_STATE);
    expect(hook().lastSeenAt).toBe(0);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('liest jedes Feld von DEFAULT_GAME_STATE unverändert zurück', async () => {
    expect(Object.keys(FULL_STATE).sort()).toEqual(Object.keys(DEFAULT_GAME_STATE).sort());
    for (const key of Object.keys(DEFAULT_GAME_STATE) as (keyof GameState)[]) {
      expect(FULL_STATE[key], key).not.toEqual(DEFAULT_GAME_STATE[key]);
    }

    const first = await mount();
    await act(() => first.hook().setValue(FULL_STATE));
    first.unmount();

    const second = await mount();
    expect(second.hook().value).toEqual(FULL_STATE);
    expect(second.hook().lastSeenAt).toBe(Date.now());
    expect(readSave()?.version).toBe(1);
  });

  it('ergänzt alte Stände: Worker als Array, fehlende Unterfelder, falsche Typen', async () => {
    writeSave(LEGACY_WORKER_ARRAY_STATE, 1234);
    const { hook } = await mount();
    const { value } = hook();

    expect(value.coins).toBe(5000);
    expect(value.workers).toEqual({});
    expect(value.preferences).toEqual({ ...DEFAULT_GAME_STATE.preferences, soundEnabled: false });
    expect(value.eventTokenBalances).toEqual({ ...DEFAULT_GAME_STATE.eventTokenBalances, eventTokenRoyal: 7 });
    expect(value.dailyChallengeBaseline).toEqual({ spins: 4, wins: 0, earnings: 0 });
    expect(value.achievementProgress).toEqual({});
    expect(value.unlockedSlotMachines).toEqual([0]);
    expect(value.unlockedAchievements).toEqual([]);
    expect(value.spinHistory).toEqual([]);
    expect(value.diamonds).toBe(0);
    expect(hook().lastSeenAt).toBe(1234);
  });

  it('nimmt einen Stand ohne savedAt als gerade eben gespeichert', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: { coins: 1 } }));
    const { hook } = await mount();
    expect(hook().lastSeenAt).toBe(Date.now());
  });

  it('fällt bei Einträgen ohne state auf die Standardwerte zurück', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, savedAt: 1 }));
    const { hook } = await mount();
    expect(hook().value).toBe(DEFAULT_GAME_STATE);
  });

  // IST: wird in Schritt 07 geändert
  it('behandelt defektes JSON wie "kein Stand" und überschreibt es beim nächsten Speichern', async () => {
    localStorage.setItem(STORAGE_KEY, BROKEN_JSON);
    const { hook } = await mount();
    expect(hook().value).toBe(DEFAULT_GAME_STATE);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(BROKEN_JSON);

    await setCoins(hook, 201);
    expect(readSave()?.state.coins).toBe(201);
  });

  // IST: wird in Schritt 17 geändert
  it('ignoriert die Versionsnummer und lädt auch eine unbekannte Version', async () => {
    writeSave({ coins: 42 }, 1, 99);
    const { hook } = await mount();
    expect(hook().value.coins).toBe(42);
  });

  // IST: wird in Schritt 07 geändert
  it('übernimmt negative Zahlen und null ungeprüft', async () => {
    writeSave({ coins: -5, diamonds: null });
    const { hook } = await mount();
    expect(hook().value.coins).toBe(-5);
    expect(hook().value.diamonds).toBeNull();
  });

  it('liest die alten Schlüssel nicht', async () => {
    localStorage.setItem('casinoIdleSlots', JSON.stringify({ version: 1, savedAt: 1, state: { coins: 9 } }));
    const { hook } = await mount();
    expect(hook().value).toBe(DEFAULT_GAME_STATE);
  });
});

describe('Speichern', () => {
  it('speichert die erste Änderung sofort und bündelt weitere mit 1 s Debounce', async () => {
    const { hook } = await mount();

    await setCoins(hook, 1);
    expect(readSave()?.state.coins).toBe(1);

    await setCoins(hook, 2);
    await advance(999);
    expect(readSave()?.state.coins).toBe(1);
    await advance(1);
    expect(readSave()?.state.coins).toBe(2);
    expect(hook().lastSaveTime).toBe(Date.now());
  });

  it('speichert bei dauernden Änderungen spätestens nach 5 s', async () => {
    const { hook } = await mount();
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const start = Date.now();
    const savedAt: number[] = [];
    write.mockImplementation(() => {
      savedAt.push(Date.now() - start);
    });

    for (let i = 0; i < 14; i++) {
      await setCoins(hook, i);
      await advance(900);
    }

    // Änderungen alle 900 ms: der Debounce läuft nie ab, nur die Obergrenze greift.
    expect(savedAt).toEqual([0, 5400, 10_800]);
  });

  it.each([
    ['pagehide', () => window.dispatchEvent(new Event('pagehide'))],
    ['visibilitychange nach hidden', () => {
      vi.spyOn(Document.prototype, 'visibilityState', 'get').mockReturnValue('hidden');
      document.dispatchEvent(new Event('visibilitychange'));
    }],
  ])('sichert bei %s sofort', async (_name, leave) => {
    const { hook } = await mount();
    await setCoins(hook, 1);
    await setCoins(hook, 2);
    expect(readSave()?.state.coins).toBe(1);

    act(() => { leave(); });
    expect(readSave()?.state.coins).toBe(2);
  });

  it('sichert nicht, solange die Seite sichtbar bleibt', async () => {
    const { hook } = await mount();
    await setCoins(hook, 1);
    await setCoins(hook, 2);
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(readSave()?.state.coins).toBe(1);
  });

  it('speichert alle 30 s auch ohne Änderung', async () => {
    const { hook } = await mount();
    await advance(29_999, 1000);
    expect(readSave()).toBeNull();
    await advance(1);
    expect(readSave()?.state.coins).toBe(hook().value.coins);
  });

  it('saveImmediately schreibt sofort und verwirft den wartenden Debounce', async () => {
    const { hook } = await mount();
    await setCoins(hook, 1);
    await setCoins(hook, 2);

    let ok = false;
    await act(async () => { ok = await hook().saveImmediately(); });
    expect(ok).toBe(true);
    expect(readSave()?.state.coins).toBe(2);

    const write = vi.spyOn(Storage.prototype, 'setItem');
    await advance(5000);
    expect(write).not.toHaveBeenCalled();
  });

  // IST: wird in Schritt 07 geändert
  it('meldet Schreibfehler nur über die Konsole und den Rückgabewert', async () => {
    const { hook } = await mount();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('voll', 'QuotaExceededError');
    });

    let ok = true;
    await act(async () => { ok = await hook().saveImmediately(); });
    expect(ok).toBe(false);
    expect(console.error).toHaveBeenCalled();
  });

  it('deleteValue löscht alle Schlüssel und setzt die Standardwerte', async () => {
    localStorage.setItem('casinoIdleSlots', 'x');
    localStorage.setItem('casino-game-state', 'y');
    const { hook } = await mount();
    await setCoins(hook, 5);

    await act(() => hook().deleteValue());
    expect(hook().value).toBe(DEFAULT_GAME_STATE);
    expect(localStorage.length).toBe(0);
  });
});

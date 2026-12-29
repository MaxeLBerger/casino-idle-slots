/** Ist-Verhalten der Persistenz im Demo-Modus (localStorage). */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BACKUP_STORAGE_KEY, BEFORE_IMPORT_STORAGE_KEY, BEFORE_LAST_IMPORT_STORAGE_KEY, CORRUPT_STORAGE_KEY, CORRUPT_STORAGE_KEYS, useSupabaseGameState } from '@/lib/persistence';
import { createExportCode, parseImport } from '@/lib/storage/save-transfer';
import { TAB_LOCK_NAME } from '@/lib/storage/tab-lock';
import { FakeChannelHub, FakeLocks } from '@/test/fake-tabs';
import { beginPendingAction } from '@/lib/storage/pending-actions';
import { DEFAULT_GAME_STATE } from '@/constants/game.constants';
import { BROKEN_JSON, FULL_STATE, LEGACY_WORKER_ARRAY_STATE } from '@/test/fixtures/saves';
import { advance, flush, readSave, STORAGE_KEY, useFixedClock, writeSave } from '@/test/helpers';
import type { GameState } from '@/types/game.types';

vi.mock('@/lib/supabase', () => ({ isDemoMode: true, supabase: null, hasBackendFeatures: false }));

async function mount() {
  const view = renderHook(() => useSupabaseGameState(DEFAULT_GAME_STATE));
  await flush();
  const hook = () => {
    const [value, setValue, deleteValue, isLoading, userId, saveImmediately, lastSaveTime, lastSeenAt, status] =
      view.result.current;
    return { value, setValue, deleteValue, isLoading, userId, saveImmediately, lastSaveTime, lastSeenAt, status };
  };
  return { hook, unmount: view.unmount };
}

const setCoins = (hook: Awaited<ReturnType<typeof mount>>['hook'], coins: number) =>
  act(async () => hook().setValue(prev => ({ ...prev, coins })));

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
    await act(async () => first.hook().setValue(FULL_STATE));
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

  it('behandelt Einträge ohne lesbaren state als unlesbar und überschreibt sie nicht', async () => {
    const raw = JSON.stringify({ version: 1, savedAt: 1 });
    localStorage.setItem(STORAGE_KEY, raw);
    const { hook } = await mount();
    expect(hook().value).toBe(DEFAULT_GAME_STATE);
    expect(hook().status.loadError).toBe('corrupt');
    expect(localStorage.getItem(CORRUPT_STORAGE_KEY)).toBe(raw);

    await setCoins(hook, 201);
    await advance(35_000, 1000);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  });

  it('sichert defektes JSON als Rohtext und überschreibt es nie von selbst', async () => {
    localStorage.setItem(STORAGE_KEY, BROKEN_JSON);
    const { hook } = await mount();
    expect(hook().value).toBe(DEFAULT_GAME_STATE);
    expect(hook().status).toMatchObject({ loadError: 'corrupt', canStartOver: true, saveError: null });
    expect(localStorage.getItem(CORRUPT_STORAGE_KEY)).toBe(BROKEN_JSON);

    // Weder Änderungen, Autosave, saveImmediately noch pagehide schreiben.
    await setCoins(hook, 201);
    await advance(65_000, 1000);
    let ok = true;
    await act(async () => { ok = await hook().saveImmediately(); });
    act(() => { window.dispatchEvent(new Event('pagehide')); });
    expect(ok).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(BROKEN_JSON);
    expect(localStorage.getItem(BACKUP_STORAGE_KEY)).toBeNull();

    // Auch ein zweiter Start lässt beides unverändert.
    const again = await mount();
    expect(again.hook().status.loadError).toBe('corrupt');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(BROKEN_JSON);
    expect(localStorage.getItem(CORRUPT_STORAGE_KEY)).toBe(BROKEN_JSON);
  });

  it('speichert nach ausdrücklichem Neuanfang wieder, die Rohfassung bleibt gesichert', async () => {
    localStorage.setItem(STORAGE_KEY, BROKEN_JSON);
    const { hook } = await mount();
    await setCoins(hook, 201);

    let started = false;
    act(() => { started = hook().status.startOver(); });
    expect(started).toBe(true);
    expect(hook().status.loadError).toBeNull();
    expect(readSave()?.state.coins).toBe(201);
    expect(localStorage.getItem(CORRUPT_STORAGE_KEY)).toBe(BROKEN_JSON);

    await setCoins(hook, 300);
    await advance(1000);
    expect(readSave()?.state.coins).toBe(300);
  });

  it('sichert eine zweite, andere Beschädigung nach einem Neuanfang in einem neuen Platz', async () => {
    localStorage.setItem(STORAGE_KEY, BROKEN_JSON);
    const first = await mount();
    act(() => { first.hook().status.startOver(); });
    first.unmount();

    const second = '{"wieder kaputt"';
    localStorage.setItem(STORAGE_KEY, second);
    const { hook } = await mount();
    expect(hook().status).toMatchObject({ loadError: 'corrupt', canStartOver: true });
    expect(localStorage.getItem(CORRUPT_STORAGE_KEYS[0])).toBe(BROKEN_JSON);
    expect(localStorage.getItem(CORRUPT_STORAGE_KEYS[1])).toBe(second);

    let started = false;
    act(() => { started = hook().status.startOver(); });
    expect(started).toBe(true);
    expect(readSave()).not.toBeNull();
    expect(localStorage.getItem(CORRUPT_STORAGE_KEYS[0])).toBe(BROKEN_JSON);
    expect(localStorage.getItem(CORRUPT_STORAGE_KEYS[1])).toBe(second);
  });

  it('bietet keinen Neuanfang an, wenn alle Plätze mit anderen Kopien belegt sind', async () => {
    CORRUPT_STORAGE_KEYS.forEach((key, i) => localStorage.setItem(key, `ältere Kopie ${i}`));
    localStorage.setItem(STORAGE_KEY, BROKEN_JSON);
    const { hook } = await mount();
    expect(hook().status).toMatchObject({ loadError: 'corrupt', canStartOver: false });

    let started = true;
    act(() => { started = hook().status.startOver(); });
    expect(started).toBe(false);
    await setCoins(hook, 5);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(BROKEN_JSON);
    CORRUPT_STORAGE_KEYS.forEach((key, i) => expect(localStorage.getItem(key)).toBe(`ältere Kopie ${i}`));
  });

  it('legt sehr große unlesbare Stände nicht doppelt ab und bietet dann keinen Neuanfang an', async () => {
    const huge = '{' + 'x'.repeat(600 * 1024);
    localStorage.setItem(STORAGE_KEY, huge);
    const { hook } = await mount();
    expect(hook().status).toMatchObject({ loadError: 'corrupt', canStartOver: false });
    CORRUPT_STORAGE_KEYS.forEach(key => expect(localStorage.getItem(key)).toBeNull());
    expect(localStorage.getItem(STORAGE_KEY)).toBe(huge);
  });

  it('verweigert den Neuanfang, wenn der Hauptschlüssel inzwischen anders aussieht', async () => {
    localStorage.setItem(STORAGE_KEY, BROKEN_JSON);
    const { hook } = await mount();
    localStorage.setItem(STORAGE_KEY, '{"anderer Tab"');

    let started = true;
    act(() => { started = hook().status.startOver(); });
    expect(started).toBe(false);
    await setCoins(hook, 5);
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"anderer Tab"');
  });

  it('meldet nicht lesbaren Speicher als nicht erreichbar und schreibt nicht', async () => {
    writeSave({ coins: 5000 });
    const before = localStorage.getItem(STORAGE_KEY);
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('gesperrt', 'SecurityError');
    });
    const { hook } = await mount();
    read.mockRestore();

    expect(hook().status).toMatchObject({ loadError: 'unavailable', canStartOver: false });
    await setCoins(hook, 1);
    await advance(35_000, 1000);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before);
  });

  it('deleteValue löscht nach einem Ladefehler nichts', async () => {
    localStorage.setItem(STORAGE_KEY, BROKEN_JSON);
    const { hook } = await mount();
    await act(() => hook().deleteValue());
    expect(localStorage.getItem(STORAGE_KEY)).toBe(BROKEN_JSON);
  });

  it('legt bei jedem erfolgreichen Laden eine Sicherung des gelesenen Stands an', async () => {
    writeSave({ coins: 42 }, 1);
    const raw = localStorage.getItem(STORAGE_KEY);
    const { hook } = await mount();
    expect(hook().status.loadError).toBeNull();
    expect(localStorage.getItem(BACKUP_STORAGE_KEY)).toBe(raw);

    // Neue Spielstände ersetzen die Sicherung erst beim nächsten Laden.
    await setCoins(hook, 43);
    expect(localStorage.getItem(BACKUP_STORAGE_KEY)).toBe(raw);
    const next = localStorage.getItem(STORAGE_KEY);
    await mount();
    expect(localStorage.getItem(BACKUP_STORAGE_KEY)).toBe(next);
  });

  it('friert die Sicherung ein, solange eine defekte Kopie liegt', async () => {
    localStorage.setItem(CORRUPT_STORAGE_KEY, BROKEN_JSON);
    localStorage.setItem(BACKUP_STORAGE_KEY, 'letzter guter Stand');
    writeSave({ coins: 1 });
    await mount();
    expect(localStorage.getItem(BACKUP_STORAGE_KEY)).toBe('letzter guter Stand');
  });

  it('lässt einen Stand aus einer neueren Version unberührt und speichert nicht', async () => {
    writeSave({ coins: 42 }, 1, 99);
    const raw = localStorage.getItem(STORAGE_KEY);
    const { hook } = await mount();
    expect(hook().value).toBe(DEFAULT_GAME_STATE);
    expect(hook().status).toMatchObject({ loadError: 'newer', canStartOver: false });

    await setCoins(hook, 5);
    await advance(35_000, 1000);
    act(() => { window.dispatchEvent(new Event('pagehide')); });
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
    CORRUPT_STORAGE_KEYS.forEach(key => expect(localStorage.getItem(key)).toBeNull());
    // Auch ein Import überschreibt ihn nicht.
    expect(hook().status.importState(FULL_STATE)).toBe('load-blocked');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  });

  it('liest v1-Stände ohne Versionsfeld wie bisher', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ savedAt: 1, state: { coins: 77 } }));
    const { hook } = await mount();
    expect(hook().status.loadError).toBeNull();
    expect(hook().value.coins).toBe(77);
  });

  it('prüft Zahlen beim Laden auf endlich und nicht negativ', async () => {
    writeSave({
      coins: -5,
      diamonds: null,
      level: 'kaputt',
      experience: '250',
      workers: { cashier: -1, host: null, dealer: 3 },
      eventTokenBalances: { eventTokenRoyal: null },
      dailyChallengeBaseline: { spins: -2, wins: 4 },
      preferences: { autoSpinBatchSize: null, soundEnabled: false },
    });
    const { hook } = await mount();
    const { value } = hook();
    expect(value.coins).toBe(0);
    expect(value.diamonds).toBe(DEFAULT_GAME_STATE.diamonds);
    expect(value.level).toBe(DEFAULT_GAME_STATE.level);
    expect(value.experience).toBe(250);
    expect(value.workers).toEqual({ cashier: 0, host: 0, dealer: 3 });
    expect(value.eventTokenBalances.eventTokenRoyal).toBe(0);
    expect(value.dailyChallengeBaseline).toEqual({ spins: 0, wins: 4, earnings: 0 });
    expect(value.preferences.autoSpinBatchSize).toBe(DEFAULT_GAME_STATE.preferences.autoSpinBatchSize);
    expect(value.preferences.soundEnabled).toBe(false);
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

  it('schreibt im Autosave und beim Verlassen nichts, solange sich nichts geändert hat', async () => {
    writeSave({ coins: 42 }, 1);
    const before = localStorage.getItem(STORAGE_KEY);
    await mount();
    // Ein anderer Tab speichert inzwischen neueren Fortschritt.
    writeSave({ coins: 9000 }, 2);
    const newer = localStorage.getItem(STORAGE_KEY);
    expect(newer).not.toBe(before);

    await advance(65_000, 1000);
    act(() => { window.dispatchEvent(new Event('pagehide')); });
    expect(localStorage.getItem(STORAGE_KEY)).toBe(newer);
  });

  it('holt eine fehlgeschlagene Speicherung im 30-s-Autosave nach', async () => {
    const { hook } = await mount();
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('voll', 'QuotaExceededError');
    });
    await setCoins(hook, 7);
    write.mockRestore();
    expect(readSave()).toBeNull();

    await advance(30_000, 1000);
    expect(readSave()?.state.coins).toBe(7);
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

  it('meldet einen vollen Speicher im Status, einmal je Fehlerphase', async () => {
    const { hook } = await mount();
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('voll', 'QuotaExceededError');
    });

    let ok = true;
    await act(async () => { ok = await hook().saveImmediately(); });
    expect(ok).toBe(false);
    expect(hook().status.saveError).toBe('quota');
    const statusAfterFirst = hook().status;
    await act(async () => { await hook().saveImmediately(); });
    expect(hook().status).toBe(statusAfterFirst);

    write.mockRestore();
    await act(async () => { ok = await hook().saveImmediately(); });
    expect(ok).toBe(true);
    expect(hook().status.saveError).toBeNull();
  });

  it('meldet andere Schreibfehler als failed', async () => {
    const { hook } = await mount();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('kaputt');
    });
    await act(async () => { await hook().saveImmediately(); });
    expect(hook().status.saveError).toBe('failed');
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

describe('Export und Import', () => {
  it('Export, Zurücksetzen, Import ergibt wieder denselben Zustand', async () => {
    const first = await mount();
    await act(async () => first.hook().setValue(FULL_STATE));
    const code = createExportCode(first.hook().value, Date.now());

    await act(async () => first.hook().setValue(DEFAULT_GAME_STATE));
    await advance(1000);
    expect(readSave()?.state).toEqual(DEFAULT_GAME_STATE);

    const parsed = parseImport(code, DEFAULT_GAME_STATE);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(first.hook().status.importState(parsed.state)).toBe('ok');
    first.unmount();

    const second = await mount();
    expect(second.hook().value).toEqual(FULL_STATE);
    // Kein Offline-Ertrag für die Zeit seit dem Export.
    expect(second.hook().lastSeenAt).toBe(Date.now());
  });

  it('sichert den bisherigen Stand samt ungespeicherter Änderung und schreibt danach nichts mehr', async () => {
    writeSave({ coins: 10 }, 1);
    const { hook } = await mount();
    await setCoins(hook, 11);
    await setCoins(hook, 12); // noch im Debounce

    expect(hook().status.importState({ ...DEFAULT_GAME_STATE, coins: 999 })).toBe('ok');
    const backup = JSON.parse(localStorage.getItem(BEFORE_IMPORT_STORAGE_KEY) ?? 'null') as { state: GameState };
    expect(backup.state.coins).toBe(12);
    expect(readSave()?.state.coins).toBe(999);

    // Weder Debounce, Autosave noch pagehide überschreiben den Import vor dem Neuladen.
    await setCoins(hook, 13);
    await advance(35_000, 1000);
    act(() => { window.dispatchEvent(new Event('pagehide')); });
    expect(readSave()?.state.coins).toBe(999);
    expect(hook().status.importState(DEFAULT_GAME_STATE)).toBe('blocked');
  });

  it('ändert nichts, wenn die Sicherung nicht geschrieben werden kann', async () => {
    writeSave({ coins: 10 }, 1);
    const before = localStorage.getItem(STORAGE_KEY);
    const { hook } = await mount();
    const write = localStorage.setItem.bind(localStorage);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key: string, value: string) => {
      if (key === BEFORE_IMPORT_STORAGE_KEY) throw new DOMException('voll', 'QuotaExceededError');
      write(key, value);
    });

    expect(hook().status.importState({ ...DEFAULT_GAME_STATE, coins: 999 })).toBe('backup-failed');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before);

    // Das normale Speichern läuft weiter.
    await setCoins(hook, 11);
    expect(readSave()?.state.coins).toBe(11);
  });
});

describe('Import bei Ladefehler und mehrfach', () => {
  it('überschreibt einen unlesbaren Stand nur, wenn seine Rohfassung gesichert ist', async () => {
    CORRUPT_STORAGE_KEYS.forEach((key, i) => localStorage.setItem(key, `ältere Kopie ${i}`));
    localStorage.setItem(STORAGE_KEY, BROKEN_JSON);
    const blocked = await mount();
    expect(blocked.hook().status.importState(FULL_STATE)).toBe('load-blocked');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(BROKEN_JSON);
    blocked.unmount();

    localStorage.clear();
    localStorage.setItem(STORAGE_KEY, BROKEN_JSON);
    const saved = await mount();
    expect(localStorage.getItem(CORRUPT_STORAGE_KEY)).toBe(BROKEN_JSON);
    expect(saved.hook().status.importState(FULL_STATE)).toBe('ok');
    expect(readSave()?.state.coins).toBe(FULL_STATE.coins);
  });

  it('meldet nicht lesbaren Speicher beim Import als blockiert', async () => {
    writeSave({ coins: 5000 });
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('gesperrt', 'SecurityError');
    });
    const { hook } = await mount();
    read.mockRestore();
    expect(hook().status.importState(FULL_STATE)).toBe('load-blocked');
  });

  it('zwei Importe hintereinander: der ursprüngliche Stand bleibt erhalten und lässt sich wiederherstellen', async () => {
    writeSave({ coins: 10 }, 1);
    const first = await mount();
    expect(first.hook().status.importState({ ...DEFAULT_GAME_STATE, coins: 999 })).toBe('ok');
    first.unmount();

    const second = await mount();
    expect(second.hook().value.coins).toBe(999);
    expect(second.hook().status.importState({ ...DEFAULT_GAME_STATE, coins: 555 })).toBe('ok');
    second.unmount();
    const original = localStorage.getItem(BEFORE_IMPORT_STORAGE_KEY);
    expect((JSON.parse(original ?? 'null') as { state: GameState }).state.coins).toBe(10);
    expect((JSON.parse(localStorage.getItem(BEFORE_LAST_IMPORT_STORAGE_KEY) ?? 'null') as { state: GameState }).state.coins).toBe(999);

    // Wiederherstellen des Ursprungs geht durch denselben Import.
    const third = await mount();
    const restored = parseImport(original ?? '', DEFAULT_GAME_STATE);
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(third.hook().status.importState(restored.state)).toBe('ok');
    expect(readSave()?.state.coins).toBe(10);
    expect(localStorage.getItem(BEFORE_IMPORT_STORAGE_KEY)).toBe(original);
    expect((JSON.parse(localStorage.getItem(BEFORE_LAST_IMPORT_STORAGE_KEY) ?? 'null') as { state: GameState }).state.coins).toBe(555);
  });
});

describe('Tab-Schutz im Speicherpfad', () => {
  let locks: FakeLocks;
  beforeEach(() => {
    locks = new FakeLocks();
    Object.defineProperty(navigator, 'locks', { value: locks.asManager(), configurable: true });
    vi.stubGlobal('BroadcastChannel', undefined);
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'locks');
    vi.unstubAllGlobals();
  });

  it('ein zweiter Tab speichert nichts, solange der erste führt', async () => {
    writeSave({ coins: 42 }, 1);
    const before = localStorage.getItem(STORAGE_KEY);
    // Der erste Tab hält den Lock.
    void locks.request(TAB_LOCK_NAME, {}, () => new Promise(() => {}));

    const { hook } = await mount();
    expect(hook().status.tabRole).toBe('follower');
    expect(hook().value.coins).toBe(42);

    await setCoins(hook, 1);
    await advance(35_000, 1000);
    let ok = true;
    await act(async () => { ok = await hook().saveImmediately(); });
    act(() => { window.dispatchEvent(new Event('pagehide')); });
    expect(ok).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before);
    expect(hook().status.importState(DEFAULT_GAME_STATE)).toBe('blocked');
  });

  it('der führende Tab speichert normal', async () => {
    const { hook } = await mount();
    expect(hook().status.tabRole).toBe('leader');
    await setCoins(hook, 5);
    await advance(1000);
    expect(readSave()?.state.coins).toBe(5);
  });

  it('Übergabe während eines Spins: der Gewinn wird noch gesichert, bevor der Tab abgibt', async () => {
    const hub = new FakeChannelHub();
    vi.stubGlobal('BroadcastChannel', class {
      constructor(name: string) {
        return hub.create(name);
      }
    });
    const { hook } = await mount();
    expect(hook().status.tabRole).toBe('leader');
    await setCoins(hook, 100);

    // Spin: Einsatz sofort, Gewinn erst nach dem Landen.
    const endSpin = beginPendingAction();
    await setCoins(hook, 90);
    const other = hub.create('casino-idle-slots:tabs');
    other.postMessage({ type: 'handover-request' });
    await advance(2000, 100);
    expect(hook().status.tabRole).toBe('leader');

    await setCoins(hook, 150);
    endSpin();
    await flush();
    expect(hook().status.tabRole).toBe('follower');
    expect(readSave()?.state.coins).toBe(150);
    other.close();
  });

  it('warnt, wenn trotz Führung ein anderer Tab den Stand schreibt (z. B. ältere Version)', async () => {
    const { hook } = await mount();
    expect(hook().status.tabRole).toBe('leader');
    expect(hook().status.foreignWrite).toBe(false);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: '{"version":1}', storageArea: localStorage }));
    });
    expect(hook().status.foreignWrite).toBe(true);
  });
});

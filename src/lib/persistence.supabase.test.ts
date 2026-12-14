/** Ist-Verhalten der Persistenz mit Backend; der Supabase-Client ist nachgebaut. */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSupabaseGameState } from '@/lib/persistence';
import { DEFAULT_GAME_STATE } from '@/constants/game.constants';
import { FULL_STATE, LEGACY_SUPABASE_ROW } from '@/test/fixtures/saves';
import { advance, flush, TODAY, useFixedClock } from '@/test/helpers';
import type { GameState } from '@/types/game.types';

type Row = Record<string, any>;

const db = vi.hoisted(() => ({
  row: null as Record<string, any> | null,
  user: null as { id: string } | null,
  loadError: null as { code: string } | null,
  saveError: null as { message: string } | null,
  /** Verzögerung der Antworten in ms (0 = sofort). */
  delay: 0,
  upserts: 0,
  deletes: 0,
}));

vi.mock('@/lib/auth', () => ({ getCurrentUser: async () => db.user }));

vi.mock('@/lib/supabase', () => {
  const respond = <T>(result: () => T): Promise<T> =>
    db.delay ? new Promise(resolve => setTimeout(() => resolve(result()), db.delay)) : Promise.resolve(result());
  const table = {
    select: () => ({
      eq: () => ({
        single: () =>
          respond(() => {
            if (db.loadError) return { data: null, error: db.loadError };
            if (!db.row) return { data: null, error: { code: 'PGRST116' } };
            return { data: structuredClone(db.row), error: null };
          }),
      }),
    }),
    upsert: (row: Record<string, any>) => {
      db.upserts += 1;
      // Wie die Datenbank: nur was JSON übersteht, kommt an.
      const stored = JSON.parse(JSON.stringify(row));
      return respond(() => {
        if (!db.saveError) db.row = stored;
        return { error: db.saveError };
      });
    },
    delete: () => ({
      eq: () => {
        db.deletes += 1;
        db.row = null;
        return respond(() => ({ error: null }));
      },
    }),
  };
  return { isDemoMode: false, supabase: { from: () => table }, hasBackendFeatures: true };
});

async function mount() {
  const view = renderHook(() => useSupabaseGameState<GameState>(DEFAULT_GAME_STATE));
  await flush();
  const hook = () => {
    const [value, setValue, deleteValue, isLoading, userId, saveImmediately, , lastSeenAt] = view.result.current;
    return { value, setValue, deleteValue, isLoading, userId, saveImmediately, lastSeenAt };
  };
  return { hook, unmount: view.unmount };
}

async function saveAndReload(state: GameState): Promise<GameState> {
  const first = await mount();
  await act(async () => first.hook().setValue(state));
  first.unmount();
  return (await mount()).hook().value;
}

beforeEach(() => {
  useFixedClock();
  Object.assign(db, {
    row: null,
    user: { id: 'user-1' },
    loadError: null,
    saveError: null,
    delay: 0,
    upserts: 0,
    deletes: 0,
  });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.useRealTimers());

describe('Rundlauf saveToSupabase / loadFromSupabase', () => {
  // Ein neues GameState-Feld ohne Zuordnung in beiden Richtungen macht diesen Test rot
  // (FULL_STATE muss es enthalten, siehe persistence.test.tsx).
  it('bringt jedes Feld zurück', async () => {
    const loaded = await saveAndReload(FULL_STATE);

    expect(loaded).toEqual({
      ...FULL_STATE,
      // IST: der Lader ergänzt ein Feld, das GameState nicht kennt.
      prestigeRank: 'bronze',
      // IST: der Zeitstempel wird durch die Speicherzeit ersetzt.
      lastTimestamp: Date.now(),
      // IST: hasCompletedOnboarding landet zusätzlich in den Einstellungen.
      preferences: { ...FULL_STATE.preferences, hasCompletedOnboarding: true },
    });
  });

  it('speichert die Gesamteinnahmen für die Bestenliste als Lauf plus Lifetime', async () => {
    await saveAndReload(FULL_STATE);
    const row = db.row as Row;
    expect(row.statistics.totalEarnings).toBe(FULL_STATE.totalEarnings + FULL_STATE.lifetimeEarnings!);
    expect(row.statistics.currentRunEarnings).toBe(FULL_STATE.totalEarnings);
    expect(row.user_id).toBe('user-1');
    expect(row.last_spin_at).toBe('2026-12-13T10:00:00.000Z');
  });

  it('überträgt nur die neuesten 50 Spins', async () => {
    const spinHistory = Array.from({ length: 60 }, (_, i) => ({ ...FULL_STATE.spinHistory[0], id: `s${i}` }));
    const loaded = await saveAndReload({ ...FULL_STATE, spinHistory });
    expect(loaded.spinHistory).toHaveLength(50);
    expect(loaded.spinHistory[0].id).toBe('s0');
  });

  it('ersetzt leere Werte durch Ersatzwerte', async () => {
    const loaded = await saveAndReload({
      ...DEFAULT_GAME_STATE,
      level: 0,
      loginStreak: 0,
      currentBet: 0,
      spinMultiplier: 0,
    });
    expect(loaded).toMatchObject({
      level: 1,
      loginStreak: 1,
      currentBet: DEFAULT_GAME_STATE.currentBet,
      spinMultiplier: 1,
      dailyChallengeDate: TODAY,
      lastLoginDate: TODAY,
    });
  });

  it('liest Zeilen aus alten Versionen mit Rückfallwerten', async () => {
    db.row = LEGACY_SUPABASE_ROW;
    const { hook } = await mount();
    expect(hook().value).toMatchObject({
      coins: 777,
      prestigePoints: 3,
      unlockedSlotMachines: [0, 1],
      totalEarnings: 4321,
      lifetimeEarnings: 0,
      lifetimeSpins: 40,
      lifetimeWins: 8,
      lifetimeBiggestWin: 250,
      loginStreak: 0,
      prestigeRank: 'bronze',
      workers: {},
      avatarId: DEFAULT_GAME_STATE.avatarId,
    });
    expect(hook().lastSeenAt).toBe(Date.parse(LEGACY_SUPABASE_ROW.updated_at));
  });
});

describe('Fehler und Sonderfälle', () => {
  it('startet ohne Zeile mit den Standardwerten, ohne Fehlermeldung', async () => {
    const { hook } = await mount();
    expect(hook().value).toBe(DEFAULT_GAME_STATE);
    expect(console.error).not.toHaveBeenCalled();
  });

  // IST: wird in Schritt 07 geändert
  it('überschreibt nach einem Ladefehler den vorhandenen Stand mit dem Standardstand', async () => {
    db.row = { user_id: 'user-1', coins: 1_000_000 };
    db.loadError = { code: '500' };
    const { hook } = await mount();
    expect(hook().value).toBe(DEFAULT_GAME_STATE);

    await act(async () => hook().setValue(prev => ({ ...prev, coins: prev.coins + 1 })));
    expect(db.row!.coins).toBe(201);
  });

  it('meldet einen Speicherfehler als false', async () => {
    const { hook } = await mount();
    db.saveError = { message: 'nein' };
    let ok = true;
    await act(async () => { ok = await hook().saveImmediately(); });
    expect(ok).toBe(false);
  });

  // IST: wird in Schritt 07 geändert
  it('verwirft Speicherwünsche, solange ein Request läuft', async () => {
    const { hook } = await mount();
    db.delay = 3000;
    await act(async () => hook().setValue(prev => ({ ...prev, coins: 1 })));
    await act(async () => hook().setValue(prev => ({ ...prev, coins: 2 })));

    await advance(10_000, 500);
    expect(db.upserts).toBe(1);
    expect(db.row!.coins).toBe(1);
  });

  it('sichert bei pagehide auch ins Backend', async () => {
    const { hook } = await mount();
    await act(async () => hook().setValue(prev => ({ ...prev, coins: 1 })));
    await act(async () => hook().setValue(prev => ({ ...prev, coins: 2 })));
    await act(async () => { window.dispatchEvent(new Event('pagehide')); });
    expect(db.row!.coins).toBe(2);
  });

  // IST (Nebenbefund, kein Schritt geplant): Braucht das Laden länger als ein Render,
  // wird der 30-s-Autosave nie eingerichtet.
  it('richtet keinen Autosave ein, wenn das Backend verzögert antwortet', async () => {
    db.delay = 100;
    const { hook } = await mount();
    await advance(100);
    expect(hook().isLoading).toBe(false);

    await advance(65_000, 1000);
    expect(db.upserts).toBe(0);
  });

  it('speichert ohne angemeldeten Nutzer nicht', async () => {
    db.user = null;
    const { hook } = await mount();
    expect(hook().isLoading).toBe(false);
    expect(hook().userId).toBeNull();

    let ok = true;
    await act(async () => {
      hook().setValue(prev => ({ ...prev, coins: 1 }));
      ok = await hook().saveImmediately();
      window.dispatchEvent(new Event('pagehide'));
    });
    await act(() => hook().deleteValue());
    expect(ok).toBe(false);
    expect(db.upserts + db.deletes).toBe(0);
  });

  it('deleteValue löscht die Zeile und setzt die Standardwerte', async () => {
    db.row = { user_id: 'user-1', coins: 9 };
    const { hook } = await mount();
    await act(() => hook().deleteValue());
    expect(db.deletes).toBe(1);
    expect(hook().value).toBe(DEFAULT_GAME_STATE);
  });
});

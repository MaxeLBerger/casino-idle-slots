import { describe, expect, it } from 'vitest';
import { DEFAULT_GAME_STATE } from '@/constants/game.constants';
import { BROKEN_JSON, FULL_STATE, LEGACY_WORKER_ARRAY_STATE } from '@/test/fixtures/saves';
import { CURRENT_SAVE_VERSION, mergeWithDefaults, migrateSave, parseSave, serializeSave } from './save-format';
import { createExportCode, createExportJson, parseImport } from './save-transfer';

const envelope = (state: unknown, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ version: 1, savedAt: 1234, state, ...extra });

describe('parseSave', () => {
  it('liest v1-Stände aus den Fixtures', () => {
    const full = parseSave(envelope(FULL_STATE));
    expect(full).toEqual({ ok: true, version: 1, savedAt: 1234, state: FULL_STATE });

    const legacy = parseSave(envelope(LEGACY_WORKER_ARRAY_STATE));
    expect(legacy.ok).toBe(true);
    if (legacy.ok) expect(mergeWithDefaults(DEFAULT_GAME_STATE, legacy.state).coins).toBe(5000);
  });

  it('behandelt fehlende oder unbrauchbare Versionsnummern wie bisher als v1', () => {
    for (const version of [undefined, null, 'eins', 0, -3, Number.NaN]) {
      const raw = JSON.stringify({ version, savedAt: 1, state: { coins: 7 } });
      expect(parseSave(raw)).toMatchObject({ ok: true, version: 1, state: { coins: 7 } });
    }
  });

  it('meldet Stände einer neueren Version, statt sie zu lesen', () => {
    expect(parseSave(JSON.stringify({ version: CURRENT_SAVE_VERSION + 1, savedAt: 1, state: {} }))).toEqual({
      ok: false,
      reason: 'newer',
      version: CURRENT_SAVE_VERSION + 1,
    });
  });

  it('meldet defektes JSON und Hüllen ohne state als unlesbar', () => {
    expect(parseSave(BROKEN_JSON)).toEqual({ ok: false, reason: 'corrupt' });
    expect(parseSave(JSON.stringify({ version: 1, savedAt: 1 }))).toEqual({ ok: false, reason: 'corrupt' });
    expect(parseSave('[]')).toEqual({ ok: false, reason: 'corrupt' });
  });

  it('liefert savedAt null, wenn es fehlt', () => {
    expect(parseSave(JSON.stringify({ version: 1, state: {} }))).toMatchObject({ ok: true, savedAt: null });
  });
});

describe('serializeSave', () => {
  it('schreibt genau die v1-Hülle, die auch ältere App-Versionen lesen', () => {
    const raw = serializeSave(FULL_STATE, 99);
    expect(JSON.parse(raw)).toEqual({ version: 1, savedAt: 99, state: FULL_STATE });
    expect(Object.keys(JSON.parse(raw) as object)).toEqual(['version', 'savedAt', 'state']);
  });
});

describe('migrateSave', () => {
  it('führt einen Stand Schritt für Schritt über die Kette', () => {
    const migrations = {
      1: (s: Record<string, unknown>) => ({ ...s, a: 1 }),
      2: (s: Record<string, unknown>) => ({ ...s, b: (s.a as number) + 1 }),
    };
    expect(migrateSave({ coins: 1 }, 1, migrations, 3)).toEqual({ coins: 1, a: 1, b: 2 });
    expect(migrateSave({ coins: 1 }, 2, migrations, 3)).toEqual({ coins: 1, b: NaN });
  });

  it('bricht ab, wenn ein Schritt fehlt', () => {
    expect(migrateSave({}, 1, {}, 2)).toBeNull();
  });

  it('lässt aktuelle Stände unverändert', () => {
    const state = { coins: 3 };
    expect(migrateSave(state, CURRENT_SAVE_VERSION)).toBe(state);
  });
});

describe('Export und Import', () => {
  it('Code und Datei ergeben wieder genau den exportierten Stand', () => {
    const withUmlaut = { ...FULL_STATE, avatarId: 'Größe' } as unknown as typeof FULL_STATE;
    for (const exported of [createExportCode(withUmlaut, 5), createExportJson(withUmlaut, 5)]) {
      const result = parseImport(exported, DEFAULT_GAME_STATE);
      expect(result).toEqual({ ok: true, state: withUmlaut, version: 1, exportedAt: 5 });
    }
  });

  it('nimmt auch eine rohe Kopie des Speicherwerts und Code mit Zeilenumbrüchen', () => {
    expect(parseImport(serializeSave(FULL_STATE, 1), DEFAULT_GAME_STATE)).toMatchObject({ ok: true, state: FULL_STATE });
    const code = createExportCode(FULL_STATE, 1);
    const wrapped = `  ${code.slice(0, 40)}\n${code.slice(40)}  `;
    expect(parseImport(wrapped, DEFAULT_GAME_STATE)).toMatchObject({ ok: true, state: FULL_STATE });
  });

  it('prüft und ergänzt importierte Stände wie beim Laden', () => {
    const result = parseImport(envelope({ coins: 10, level: -4, workers: [] }), DEFAULT_GAME_STATE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.level).toBe(0);
    expect(result.state.workers).toEqual({});
    expect(result.state.preferences).toEqual(DEFAULT_GAME_STATE.preferences);
  });

  it.each([
    ['kein JSON', 'hallo', 'unreadable'],
    ['kaputter Code', 'CIS1:@@@', 'unreadable'],
    ['ohne Version', JSON.stringify({ state: { coins: 1 } }), 'not-a-save'],
    ['ohne Coins', envelope({ level: 3 }), 'not-a-save'],
    ['leerer Stand', envelope({}), 'not-a-save'],
    ['fremde App', envelope({ coins: 1 }, { app: 'andere-app' }), 'not-a-save'],
    ['neuere Version', JSON.stringify({ version: 99, savedAt: 1, state: { coins: 1 } }), 'newer'],
  ])('lehnt %s ab', (_name, input, error) => {
    expect(parseImport(input, DEFAULT_GAME_STATE)).toEqual({ ok: false, error });
  });
});

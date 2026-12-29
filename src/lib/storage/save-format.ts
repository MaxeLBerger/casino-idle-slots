import type { GameState } from '@/types/game.types'

/**
 * Speicherform des lokalen Spielstands als reine Funktionen.
 *
 * Hülle: `{ version, savedAt, state }` unter `casino-idle-slots:v1`, `state` ist der
 * flache GameState. Diese Form ist seit v1 unverändert. Ältere App-Versionen lesen
 * `version` nicht und mergen `state` über ihre Defaults; solange die Form gleich
 * bleibt, kann also auch eine zurückgerollte Version jeden hier geschriebenen Stand
 * lesen. Wer die Form ändert, erhöht CURRENT_SAVE_VERSION, ergänzt MIGRATIONS und
 * prüft, was eine ältere Version mit dem neuen Stand anfängt.
 */
export const CURRENT_SAVE_VERSION = 1

type UnknownRecord = Record<string, unknown>

/** Hebt einen Stand von Version n auf n + 1 an (Schlüssel: n). */
export type Migration = (state: UnknownRecord) => UnknownRecord

/** Migrationskette ab v1. Noch leer: v1 ist die aktuelle Form. */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {}

export type ParsedSave =
  | { ok: true; version: number; savedAt: number | null; state: Partial<GameState> }
  /** corrupt: nicht lesbar; newer: von einer neueren App-Version geschrieben. */
  | { ok: false; reason: 'corrupt' | 'newer'; version?: number }

export function isPlainObject(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Versionsnummer einer Hülle. Fehlt sie oder ist sie keine Zahl, gilt der Stand als
 * v1: so haben ihn alle bisherigen Versionen behandelt.
 */
export function readSaveVersion(envelope: UnknownRecord): number {
  const v = envelope.version
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 1) return 1
  return v
}

/** Führt einen Stand über die Migrationskette auf die Zielversion. */
export function migrateSave(
  state: UnknownRecord,
  fromVersion: number,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
  target: number = CURRENT_SAVE_VERSION,
): UnknownRecord | null {
  let current = state
  for (let v = fromVersion; v < target; v++) {
    const step = migrations[v]
    if (!step) return null
    current = step(current)
  }
  return current
}

/** Liest eine gespeicherte Hülle. Wirft nie. */
export function parseSave(raw: string): ParsedSave {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, reason: 'corrupt' }
  }
  if (!isPlainObject(parsed) || !isPlainObject(parsed.state)) return { ok: false, reason: 'corrupt' }

  const version = readSaveVersion(parsed)
  if (version > CURRENT_SAVE_VERSION) return { ok: false, reason: 'newer', version }

  const state = migrateSave(parsed.state, version)
  if (!state) return { ok: false, reason: 'corrupt' }

  const savedAt = typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt) ? parsed.savedAt : null
  return { ok: true, version, savedAt, state: state as Partial<GameState> }
}

export function serializeSave(state: GameState, savedAt: number): string {
  return JSON.stringify({ version: CURRENT_SAVE_VERSION, savedAt, state })
}

/**
 * Endliche, nicht negative Zahl oder der Ersatzwert. Zahlen als Text (z. B.
 * "5000") werden übernommen statt verworfen, damit nichts Lesbares verloren geht.
 */
function toSafeNumber(value: unknown, fallback: number): number {
  const n = typeof value === 'number'
    ? value
    : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  if (!Number.isFinite(n)) return fallback
  return Math.max(0, n)
}

/** Nur Werte, die keine gültige Zahl sind, werden ersetzt; gültige bleiben unverändert. */
function sanitizeNumberRecord(record: UnknownRecord, defaults: UnknownRecord): UnknownRecord {
  const out: UnknownRecord = { ...record }
  for (const [key, value] of Object.entries(record)) {
    const preset = defaults[key]
    const fallback = typeof preset === 'number' ? preset : 0
    if (typeof value === 'number' || typeof value === 'string' || value === null || value === undefined) {
      out[key] = toSafeNumber(value, fallback)
    }
  }
  return out
}

/**
 * Führt einen geladenen Save mit den Defaults zusammen. Neue Felder aus späteren
 * Versionen bekommen so ihren Default statt `undefined` zu sein. Zahlenfelder
 * werden auf endlich und nicht negativ geprüft.
 */
export function mergeWithDefaults(base: GameState, loaded: Partial<GameState> | null): GameState {
  if (!loaded) return base

  // Der geladene Stand ist ungeprüft, deshalb hier Feld für Feld als unbekannt behandelt.
  const defaults = base as unknown as UnknownRecord
  const saved = loaded as UnknownRecord
  const merged: UnknownRecord = { ...defaults, ...saved }

  // Verschachtelte Objekte einzeln mergen, damit fehlende Unterfelder ergänzt werden.
  for (const key of ['preferences', 'eventTokenBalances', 'dailyChallengeBaseline', 'achievementProgress'] as const) {
    if (defaults[key] && typeof defaults[key] === 'object') {
      merged[key] = { ...defaults[key], ...((saved[key] as object) ?? {}) }
    }
  }

  // `workers` wurde in alten Ständen teils als Array gespeichert.
  if (Array.isArray(merged.workers)) merged.workers = {}
  if (!merged.workers || typeof merged.workers !== 'object') merged.workers = {}

  if (!Array.isArray(merged.unlockedSlotMachines) || merged.unlockedSlotMachines.length === 0) {
    merged.unlockedSlotMachines = [0]
  }
  if (!Array.isArray(merged.unlockedAchievements)) merged.unlockedAchievements = []
  if (!Array.isArray(merged.spinHistory)) merged.spinHistory = []

  // Zahlen prüfen: NaN, Infinity und null kommen aus JSON als null an, negative
  // Werte würden die Ökonomie verfälschen.
  for (const key of Object.keys(defaults)) {
    const fallback = defaults[key]
    if (typeof fallback === 'number') merged[key] = toSafeNumber(merged[key], fallback)
  }
  for (const key of ['eventTokenBalances', 'dailyChallengeBaseline', 'achievementProgress', 'workers'] as const) {
    if (isPlainObject(merged[key])) {
      const fallbacks = defaults[key]
      merged[key] = sanitizeNumberRecord(merged[key], isPlainObject(fallbacks) ? fallbacks : {})
    }
  }
  if (isPlainObject(merged.preferences) && isPlainObject(defaults.preferences)) {
    const prefs: UnknownRecord = { ...merged.preferences }
    for (const [key, fallback] of Object.entries(defaults.preferences)) {
      if (typeof fallback === 'number') prefs[key] = toSafeNumber(prefs[key], fallback)
    }
    merged.preferences = prefs
  }

  return merged as unknown as GameState
}

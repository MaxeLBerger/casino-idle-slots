import type { GameState } from '@/types/game.types'
import { CURRENT_SAVE_VERSION, isPlainObject, mergeWithDefaults, parseSave } from './save-format'

/**
 * Export und Import des Spielstands (Datei und Textcode). Eigene Datei, damit der
 * Code nur mit den Einstellungen nachgeladen wird.
 */

/** Kennung im Textcode; die Ziffer ist die Version des Codes, nicht des Stands. */
const CODE_PREFIX = 'CIS1:'
const EXPORT_APP_ID = 'casino-idle-slots'

export type ImportError = 'unreadable' | 'newer' | 'not-a-save'

export type ImportResult =
  | { ok: true; state: GameState; version: number; exportedAt: number | null }
  | { ok: false; error: ImportError }

/** Exportdatei: dieselbe Hülle wie im Speicher, dazu eine Kennung. */
export function createExportJson(state: GameState, exportedAt: number): string {
  return JSON.stringify({ app: EXPORT_APP_ID, version: CURRENT_SAVE_VERSION, savedAt: exportedAt, state }, null, 2)
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function base64ToUtf8(base64: string): string {
  const binary = atob(base64)
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

/** Textcode zum Kopieren: Kennung plus Base64 der kompakten Hülle. */
export function createExportCode(state: GameState, exportedAt: number): string {
  const json = JSON.stringify({ app: EXPORT_APP_ID, version: CURRENT_SAVE_VERSION, savedAt: exportedAt, state })
  return CODE_PREFIX + utf8ToBase64(json)
}

/**
 * Liest einen Textcode oder den Inhalt einer Exportdatei (auch eine rohe Kopie des
 * Speicherwerts). Strenger als das Laden: ein Import ersetzt einen funktionierenden
 * Stand, also muss erkennbar ein Spielstand vorliegen.
 */
export function parseImport(input: string, defaults: GameState): ImportResult {
  const text = input.trim()
  let json = text
  if (text.startsWith(CODE_PREFIX)) {
    try {
      json = base64ToUtf8(text.slice(CODE_PREFIX.length).replace(/\s+/g, ''))
    } catch {
      return { ok: false, error: 'unreadable' }
    }
  }

  let envelope: unknown
  try {
    envelope = JSON.parse(json)
  } catch {
    return { ok: false, error: 'unreadable' }
  }
  if (!isPlainObject(envelope) || typeof envelope.version !== 'number' || !isPlainObject(envelope.state)) {
    return { ok: false, error: 'not-a-save' }
  }
  if (envelope.app !== undefined && envelope.app !== EXPORT_APP_ID) return { ok: false, error: 'not-a-save' }
  const coins = envelope.state.coins
  if (typeof coins !== 'number' || !Number.isFinite(coins)) return { ok: false, error: 'not-a-save' }

  const parsed = parseSave(json)
  if (!parsed.ok) return { ok: false, error: parsed.reason === 'newer' ? 'newer' : 'not-a-save' }
  return {
    ok: true,
    state: mergeWithDefaults(defaults, parsed.state),
    version: parsed.version,
    exportedAt: parsed.savedAt,
  }
}

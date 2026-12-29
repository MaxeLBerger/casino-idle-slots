import { useEffect, useState, useRef, useCallback, useMemo } from 'react'
import { supabase, isDemoMode } from './supabase'
import { getCurrentUser, type UserInfo } from './auth'
import type { GameState } from '../types/game.types'

export type { UserInfo }

// Im Demo-Modus (keine Supabase-Konfiguration) läuft die Persistenz komplett
// über localStorage. Vorher war der Demo-Pfad ein No-Op mit `return true`, d. h.
// es wurde überhaupt nichts gespeichert und jeder Reload hat den Fortschritt
// gelöscht.
//
// Sicherheitsregel: Ein Stand, der nicht gelesen werden konnte, wird nie
// automatisch überschrieben oder gelöscht. Schlägt das Laden fehl, speichert die
// Sitzung gar nicht, bis der Spieler ausdrücklich entscheidet (`startOver`, nur
// wenn die unlesbare Rohfassung nachweislich gesichert ist) oder neu lädt.

const SAVE_DEBOUNCE_MS = 1000
const AUTO_SAVE_INTERVAL_MS = 30000
/**
 * Obergrenze für den Debounce. Das Idle-Einkommen ändert den State im
 * Sekundentakt und würde einen reinen Debounce dauerhaft zurücksetzen. Ohne
 * dieses Limit hätte nur noch der 30-Sekunden-Autosave gespeichert.
 */
const SAVE_MAX_WAIT_MS = 5000

const STORAGE_KEY = 'casino-idle-slots:v1'
/** Rohtext eines Stands, der nicht gelesen werden konnte. Wird nie überschrieben. */
export const CORRUPT_STORAGE_KEY = `${STORAGE_KEY}:corrupt`
/**
 * Plätze für unlesbare Rohfassungen: der erste behält den alten Namen, weitere
 * kommen hinzu, falls nach einem Neuanfang erneut etwas unlesbar wird. Die
 * Obergrenzen (Anzahl und Größe) halten den Browser-Speicher für den
 * eigentlichen Spielstand frei. Sind alle Plätze belegt, gibt es keinen
 * Neuanfang; der Stand bleibt dann unberührt im Hauptschlüssel liegen.
 */
export const CORRUPT_STORAGE_KEYS: [string, string, string] = [CORRUPT_STORAGE_KEY, `${CORRUPT_STORAGE_KEY}:2`, `${CORRUPT_STORAGE_KEY}:3`]
const MAX_CORRUPT_BACKUP_CHARS = 512 * 1024
/**
 * Sicherung des zuletzt erfolgreich gelesenen Stands, bei jedem erfolgreichen
 * Laden erneuert. Solange eine defekte Kopie liegt, bleibt sie eingefroren, damit
 * der letzte gute Stand vor dem Defekt nicht durch einen Neuanfang verdrängt wird.
 */
export const BACKUP_STORAGE_KEY = `${STORAGE_KEY}:backup`
const LEGACY_STORAGE_KEYS = ['casinoIdleSlots', 'casino-game-state']

interface StoredSave<T> {
  version: number
  savedAt: number
  state: T
}

/** Warum das Laden fehlschlug: Stand unlesbar oder Speicher/Backend nicht erreichbar. */
export type LoadErrorKind = 'corrupt' | 'unavailable'
/** Warum das letzte Speichern fehlschlug. */
export type SaveErrorKind = 'quota' | 'failed'

type SaveResult = 'ok' | SaveErrorKind

type LoadResult<S> =
  | { status: 'empty' }
  | { status: 'ok'; state: S; savedAt: number }
  | { status: 'error'; reason: LoadErrorKind; backedUp: boolean }

export interface PersistenceStatus {
  /** Laden fehlgeschlagen. Solange gesetzt, wird nichts gespeichert. */
  loadError: LoadErrorKind | null
  /** Der unlesbare Stand liegt nachweislich in einem Platz aus CORRUPT_STORAGE_KEYS; `startOver` ist möglich. */
  canStartOver: boolean
  /** Das letzte Speichern ist fehlgeschlagen (gemeldet einmal je Fehlerphase). */
  saveError: SaveErrorKind | null
  /**
   * Ausdrückliche Entscheidung des Spielers nach einem unlesbaren Stand: ab jetzt
   * mit dem aktuellen Stand weiterspeichern. Liefert false, wenn die Sicherung
   * nicht (mehr) zum Hauptschlüssel passt; dann bleibt Speichern gesperrt.
   */
  startOver: () => boolean
}

type UnknownRecord = Record<string, unknown>

/** `prestigeRank` kennt GameState nicht, reist aber seit v1 mit der Zeile mit. */
type PersistedState = GameState & { prestigeRank?: string }

function todayUtc(): string {
  return new Date().toISOString().split('T')[0] ?? ''
}

function isPlainObject(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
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
function mergeWithDefaults(base: GameState, loaded: Partial<GameState> | null): GameState {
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

function isQuotaError(error: unknown): boolean {
  if (!(error instanceof DOMException)) return false
  return error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED' || error.code === 22
}

function saveToLocalStorage<T>(data: T): SaveResult {
  try {
    const payload: StoredSave<T> = { version: 1, savedAt: Date.now(), state: data }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    return 'ok'
  } catch (error) {
    console.error('[Persistence] Error saving to localStorage:', error)
    return isQuotaError(error) ? 'quota' : 'failed'
  }
}

/** Liegt dieser Rohtext schon in einem der Plätze für unlesbare Stände? */
function isCorruptCopyStored(raw: string): boolean {
  return CORRUPT_STORAGE_KEYS.some(key => localStorage.getItem(key) === raw)
}

function hasCorruptCopy(): boolean {
  return CORRUPT_STORAGE_KEYS.some(key => localStorage.getItem(key) !== null)
}

/**
 * Legt den Rohtext eines unlesbaren Stands in einem freien Platz ab. Belegte
 * Plätze werden nie überschrieben. Liefert true nur, wenn die Kopie
 * nachweislich identisch in einem Platz liegt.
 */
function backUpCorruptSave(raw: string): boolean {
  try {
    if (isCorruptCopyStored(raw)) return true
    if (raw.length > MAX_CORRUPT_BACKUP_CHARS) return false
    const free = CORRUPT_STORAGE_KEYS.find(key => localStorage.getItem(key) === null)
    if (!free) return false
    localStorage.setItem(free, raw)
    return localStorage.getItem(free) === raw
  } catch (error) {
    console.error('[Persistence] Could not back up unreadable save:', error)
    return false
  }
}

function rotateBackup(raw: string): void {
  try {
    if (hasCorruptCopy()) return
    localStorage.setItem(BACKUP_STORAGE_KEY, raw)
  } catch (error) {
    // Die Sicherung ist ein Zusatz; scheitert sie, läuft das Spiel normal weiter.
    console.warn('[Persistence] Could not write backup:', error)
  }
}

function loadFromLocalStorage(): LoadResult<Partial<GameState>> {
  let raw: string | null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch (error) {
    console.error('[Persistence] localStorage not readable:', error)
    return { status: 'error', reason: 'unavailable', backedUp: false }
  }
  if (raw === null || raw === '') return { status: 'empty' }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    console.error('[Persistence] Save is not valid JSON, keeping it untouched:', error)
    return { status: 'error', reason: 'corrupt', backedUp: backUpCorruptSave(raw) }
  }

  if (!isPlainObject(parsed) || !isPlainObject(parsed.state)) {
    console.error('[Persistence] Save has no readable state, keeping it untouched')
    return { status: 'error', reason: 'corrupt', backedUp: backUpCorruptSave(raw) }
  }

  rotateBackup(raw)
  const savedAt = typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt) ? parsed.savedAt : Date.now()
  return { status: 'ok', state: parsed.state as Partial<GameState>, savedAt }
}

function clearLocalStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
    for (const key of LEGACY_STORAGE_KEYS) localStorage.removeItem(key)
  } catch (error) {
    console.error('[Persistence] Error clearing localStorage:', error)
  }
}

type GameStateRow = ReturnType<typeof toGameStateRow>

/** So kann eine Zeile zurückkommen: ältere Zeilen haben Spalten und JSON-Felder nicht. */
type LoadedRow = Partial<Omit<GameStateRow, 'upgrades' | 'statistics' | 'daily_challenges' | 'preferences'>> & {
  upgrades?: Partial<GameStateRow['upgrades']> | null
  statistics?: Partial<GameStateRow['statistics']> | null
  daily_challenges?: Partial<GameStateRow['daily_challenges'][number]>[] | null
  preferences?: Partial<GameStateRow['preferences']> | null
  slots_unlocked?: number[] | null
  updated_at?: string | null
}

/** Zeile der Tabelle `game_states`. Die Zuordnung ist unverändert gegenüber v1. */
function toGameStateRow(data: PersistedState, uid: string) {
  return {
    user_id: uid,
    coins: data.coins || 0,
    diamonds: data.diamonds || 0,
    level: data.level || 1,
    experience: data.experience || 0,
    prestige_points: data.prestigePoints || 0,
    prestige_level: data.prestigeLevel || 0,
    prestige_rank: data.prestigeRank || 'bronze',
    unlocked_slot_machines: data.unlockedSlotMachines || [0],
    // Die Tabelle hat feste Spalten; zusätzliche Felder reisen in den
    // vorhandenen JSON-Spalten mit, damit das Schema unverändert bleibt.
    upgrades: {
      spinPowerLevel: data.spinPowerLevel || 0,
      idleIncomeLevel: data.idleIncomeLevel || 0,
      spinMultiplier: data.spinMultiplier || 1,
      idleIncomePerSecond: data.idleIncomePerSecond || 0,
      reelSpeedLevel: data.reelSpeedLevel || 0,
      jackpotChanceLevel: data.jackpotChanceLevel || 0,
      workerEfficiencyLevel: data.workerEfficiencyLevel || 0,
      offlineEarningsLevel: data.offlineEarningsLevel || 0
    },
    achievements: data.unlockedAchievements || [],
    statistics: {
      totalSpins: data.totalSpins || 0,
      biggestWin: data.biggestWin || 0,
      // Save cumulative total for Leaderboard compatibility
      totalEarnings: (data.totalEarnings || 0) + (data.lifetimeEarnings || 0),
      // Save separate fields for state restoration
      currentRunEarnings: data.totalEarnings || 0,
      lifetimeEarnings: data.lifetimeEarnings || 0,
      lifetimeSpins: data.lifetimeSpins || 0,
      lifetimeWins: data.lifetimeWins || 0,
      lifetimeBiggestWin: data.lifetimeBiggestWin || 0,
      loginDateIsLocal: data.loginDateIsLocal || false,
      totalWins: data.totalWins || 0,
      winStreak: data.winStreak || 0,
      maxWinStreak: data.maxWinStreak || 0,
      totalUpgrades: data.totalUpgrades || 0,
      totalPrestigeEarned: data.totalPrestigeEarned || 0,
      currentSlotMachine: data.currentSlotMachine || 0,
      currentBet: data.currentBet || 0,
      achievementProgress: data.achievementProgress || {},
      lastSeenAt: Date.now()
    },
    daily_challenges: [{
      date: data.dailyChallengeDate || todayUtc(),
      progress: data.dailyChallengeProgress || 0,
      completed: data.dailyChallengeCompleted || false,
      claimed: data.dailyChallengeClaimed || false,
      baseline: data.dailyChallengeBaseline || { spins: 0, wins: 0, earnings: 0 },
      rule: data.dailyChallengeRule || 1
    }],
    event_token_balances: data.eventTokenBalances || {},
    preferences: {
      ...(data.preferences || {}),
      hasCompletedOnboarding: data.hasCompletedOnboarding || false
    },
    workers: data.workers || {},
    spin_history: (data.spinHistory || []).slice(0, 50), // Optimistic save batching: only sync tail window
    avatar: { id: data.avatarId || 'male' },
    last_daily_reset: data.dailyChallengeDate || null,
    last_login_date: data.lastLoginDate || todayUtc(),
    login_streak: data.loginStreak || 1,
    last_spin_at: data.spinHistory?.[0]?.timestamp ? new Date(data.spinHistory[0].timestamp).toISOString() : null
  }
}

export function useSupabaseGameState(
  defaultValue: GameState
): [
  value: GameState,
  setValue: (newValue: GameState | ((prev: GameState) => GameState)) => void,
  deleteValue: () => Promise<void>,
  isLoading: boolean,
  userId: string | null,
  saveImmediately: () => Promise<boolean>,
  lastSaveTime: number,
  /** Zeitpunkt des letzten Speicherns aus dem geladenen Save, Basis für Offline-Einkommen. */
  lastSeenAt: number,
  /** Lade- und Speicherfehler für Hinweise an den Spieler. */
  status: PersistenceStatus
] {
  const [value, setValue] = useState<GameState>(defaultValue)
  const [isLoading, setIsLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)
  const [lastSaveTime, setLastSaveTime] = useState<number>(Date.now())
  const [lastSeenAt, setLastSeenAt] = useState<number>(0)
  const [loadError, setLoadError] = useState<LoadErrorKind | null>(null)
  const [corruptBackedUp, setCorruptBackedUp] = useState(false)
  const [saveError, setSaveError] = useState<SaveErrorKind | null>(null)

  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const autoSaveIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const currentValueRef = useRef<GameState>(defaultValue)
  const isInitializedRef = useRef(false)
  /** Laden fehlgeschlagen: jeder Schreib- und Löschpfad ist gesperrt. */
  const loadFailedRef = useRef(false)
  const loadErrorRef = useRef<LoadErrorKind | null>(null)
  const saveErrorRef = useRef<SaveErrorKind | null>(null)
  /** Laufender Upsert; weitere Speicherwünsche werden danach nachgeholt statt verworfen. */
  const inFlightRef = useRef<Promise<boolean> | null>(null)
  const queuedRef = useRef<Promise<boolean> | null>(null)
  const userIdRef = useRef<string | null>(null)
  const lastPersistAttemptRef = useRef<number>(0)
  /**
   * Änderungszähler: steigt bei jeder Änderung über `setValue`. `savedVersionRef`
   * hält den Stand des letzten erfolgreichen Ladens bzw. Speicherns. Autosave und
   * Flush schreiben nur, wenn beide abweichen, damit ein ruhender, veralteter Tab
   * oder ein zweites Gerät neueren Fortschritt nicht alle 30 s überschreibt.
   */
  const changeVersionRef = useRef(0)
  const savedVersionRef = useRef(0)

  const reportSave = useCallback((result: SaveResult) => {
    if (result === 'ok') {
      setLastSaveTime(Date.now())
      if (saveErrorRef.current) {
        saveErrorRef.current = null
        setSaveError(null)
      }
    } else if (saveErrorRef.current !== result) {
      saveErrorRef.current = result
      setSaveError(result)
    }
  }, [])

  const saveToSupabase = useCallback(async (data: GameState, uid: string): Promise<boolean> => {
    if (loadFailedRef.current) return false

    // Demo-Modus: lokal speichern statt in die Cloud.
    if (isDemoMode || !supabase) {
      const version = changeVersionRef.current
      const result = saveToLocalStorage(data)
      if (result === 'ok') savedVersionRef.current = version
      reportSave(result)
      return result === 'ok'
    }

    const client = supabase
    const start = (payload: GameState, owner: string): Promise<boolean> => {
      const version = changeVersionRef.current
      const run = (async () => {
        try {
          const { error } = await client
            .from('game_states')
            .upsert(toGameStateRow(payload, owner), {
              onConflict: 'user_id'
            })

          if (error) {
            console.error('[Persistence] Error saving to Supabase:', error)
            reportSave('failed')
            return false
          }

          savedVersionRef.current = Math.max(savedVersionRef.current, version)
          reportSave('ok')
          return true
        } catch (error) {
          console.error('[Persistence] Exception while saving:', error)
          reportSave('failed')
          return false
        }
      })()
      inFlightRef.current = run
      void run.finally(() => {
        if (inFlightRef.current === run) inFlightRef.current = null
      })
      return run
    }

    // Läuft schon ein Request, wird genau ein Nachzügler mit dem dann aktuellen
    // Stand eingereiht. So kommen die Schreibvorgänge in Reihenfolge an.
    if (inFlightRef.current) {
      if (!queuedRef.current) {
        queuedRef.current = inFlightRef.current.then(() => {
          queuedRef.current = null
          if (loadFailedRef.current) return false
          return start(currentValueRef.current, userIdRef.current ?? uid)
        })
      }
      return queuedRef.current
    }

    return start(data, uid)
  }, [reportSave])

  const loadFromSupabase = useCallback(async (uid: string): Promise<LoadResult<GameState>> => {
    // Demo-Modus: aus localStorage laden.
    if (isDemoMode || !supabase) {
      const local = loadFromLocalStorage()
      if (local.status !== 'ok') return local
      return { status: 'ok', state: mergeWithDefaults(defaultValue, local.state), savedAt: local.savedAt }
    }

    try {
      const { data, error} = await supabase
        .from('game_states')
        .select('*')
        .eq('user_id', uid)
        .single<LoadedRow>()

      if (error) {
        if (error.code === 'PGRST116') {
          return { status: 'empty' }
        }
        console.error('[Persistence] Error loading from Supabase:', error)
        return { status: 'error', reason: 'unavailable', backedUp: false }
      }

      if (!data) return { status: 'empty' }

      const daily = data.daily_challenges?.[0]
      const prefs = data.preferences || {}
      const savedAt = data.statistics?.lastSeenAt ?? (data.updated_at ? new Date(data.updated_at).getTime() : Date.now())

      const gameState = mergeWithDefaults(defaultValue, {
        coins: data.coins,
        diamonds: data.diamonds || 0,
        level: data.level,
        experience: data.experience,
        prestigePoints: data.prestige_points,
        prestigeLevel: data.prestige_level || 0,
        prestigeRank: data.prestige_rank || 'bronze',
        unlockedSlotMachines: data.unlocked_slot_machines || data.slots_unlocked || [0],
        spinPowerLevel: data.upgrades?.spinPowerLevel || 0,
        idleIncomeLevel: data.upgrades?.idleIncomeLevel || 0,
        spinMultiplier: data.upgrades?.spinMultiplier || 1,
        idleIncomePerSecond: data.upgrades?.idleIncomePerSecond || 0,
        reelSpeedLevel: data.upgrades?.reelSpeedLevel || 0,
        jackpotChanceLevel: data.upgrades?.jackpotChanceLevel || 0,
        workerEfficiencyLevel: data.upgrades?.workerEfficiencyLevel || 0,
        offlineEarningsLevel: data.upgrades?.offlineEarningsLevel || 0,
        unlockedAchievements: data.achievements || [],
        achievementProgress: data.statistics?.achievementProgress || {},
        totalSpins: data.statistics?.totalSpins || 0,
        biggestWin: data.statistics?.biggestWin || 0,
        // Restore current run earnings from specific field, fallback to totalEarnings if missing (legacy support)
        // If currentRunEarnings is present, totalEarnings in DB is the cumulative total (Lifetime + Current)
        totalEarnings: data.statistics?.currentRunEarnings ?? data.statistics?.totalEarnings ?? 0,
        lifetimeEarnings: data.statistics?.lifetimeEarnings || 0,
        lifetimeSpins: data.statistics?.lifetimeSpins ?? data.statistics?.totalSpins ?? 0,
        lifetimeWins: data.statistics?.lifetimeWins ?? data.statistics?.totalWins ?? 0,
        lifetimeBiggestWin: data.statistics?.lifetimeBiggestWin ?? data.statistics?.biggestWin ?? 0,
        totalWins: data.statistics?.totalWins || 0,
        winStreak: data.statistics?.winStreak || 0,
        maxWinStreak: data.statistics?.maxWinStreak || 0,
        totalUpgrades: data.statistics?.totalUpgrades || 0,
        totalPrestigeEarned: data.statistics?.totalPrestigeEarned || 0,
        currentSlotMachine: data.statistics?.currentSlotMachine || 0,
        currentBet: data.statistics?.currentBet || defaultValue.currentBet,
        dailyChallengeDate: daily?.date || '',
        dailyChallengeRule: daily?.rule || 1,
        dailyChallengeProgress: daily?.progress || 0,
        dailyChallengeCompleted: daily?.completed || false,
        dailyChallengeClaimed: daily?.claimed || false,
        dailyChallengeBaseline: daily?.baseline || { spins: 0, wins: 0, earnings: 0 },
        eventTokenBalances: data.event_token_balances || {},
        preferences: prefs,
        hasCompletedOnboarding: prefs.hasCompletedOnboarding || false,
        workers: data.workers || {},
        spinHistory: data.spin_history || [],
        avatarId: data.avatar?.id || defaultValue.avatarId,
        lastLoginDate: data.last_login_date || '',
        loginDateIsLocal: data.statistics?.loginDateIsLocal || false,
        loginStreak: data.login_streak || 0,
        lastTimestamp: savedAt
      } as unknown as Partial<GameState>)

      return { status: 'ok', state: gameState, savedAt }
    } catch (error) {
      console.error('[Persistence] Exception while loading:', error)
      return { status: 'error', reason: 'unavailable', backedUp: false }
    }
  }, [defaultValue])

  useEffect(() => {
    let mounted = true

    const failLoad = (reason: LoadErrorKind, backedUp: boolean) => {
      loadFailedRef.current = true
      loadErrorRef.current = reason
      if (mounted) {
        setLoadError(reason)
        setCorruptBackedUp(backedUp)
      }
    }

    const initialize = async () => {
      if (isInitializedRef.current) return

      try {
        const user = await getCurrentUser()
        if (!mounted) return

        const uid = user?.id || null
        setUserId(uid)
        userIdRef.current = uid

        let initial = defaultValue
        let seenAt = 0

        if (uid) {
          const result = await loadFromSupabase(uid)
          if (result.status === 'ok') {
            initial = result.state
            seenAt = result.savedAt
          } else if (result.status === 'error') {
            failLoad(result.reason, result.backedUp)
          }
        }

        if (mounted) {
          setValue(initial)
          currentValueRef.current = initial
          setLastSeenAt(seenAt)
        }

        isInitializedRef.current = true
      } catch (error) {
        console.error('[Persistence] Initialization error:', error)
        // Unklar, ob ein Stand existiert: nichts überschreiben.
        loadFailedRef.current = true
        if (userIdRef.current) failLoad('unavailable', false)
        if (mounted) {
          setValue(defaultValue)
          currentValueRef.current = defaultValue
        }
        isInitializedRef.current = true
      } finally {
        if (mounted) {
          setIsLoading(false)
        }
      }
    }

    void initialize()

    return () => {
      mounted = false
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
      if (autoSaveIntervalRef.current) clearInterval(autoSaveIntervalRef.current)
    }
  }, [defaultValue, loadFromSupabase])

  // Hängt an `isLoading`, nicht nur an der Ref: antwortet das Backend langsamer
  // als ein Render, ist `userId` schon gesetzt, das Laden aber noch nicht fertig.
  // Ohne diese Abhängigkeit wurde der Autosave dann nie eingerichtet.
  useEffect(() => {
    if (!userId || isLoading || !isInitializedRef.current) return

    autoSaveIntervalRef.current = setInterval(() => {
      if (changeVersionRef.current === savedVersionRef.current) return
      if (currentValueRef.current) {
        void saveToSupabase(currentValueRef.current, userId)
      }
    }, AUTO_SAVE_INTERVAL_MS)

    return () => {
      if (autoSaveIntervalRef.current) {
        clearInterval(autoSaveIntervalRef.current)
      }
    }
  }, [userId, isLoading, saveToSupabase])

  // Beim Schließen des Tabs bzw. beim Wechsel in den Hintergrund sofort sichern,
  // damit der Offline-Zeitstempel stimmt und nichts verloren geht.
  useEffect(() => {
    const flush = () => {
      const uid = userIdRef.current
      if (!uid || !isInitializedRef.current) return
      if (changeVersionRef.current === savedVersionRef.current) return
      void saveToSupabase(currentValueRef.current, uid)
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }

    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [saveToSupabase])

  const setValueAndPersist = useCallback((newValue: GameState | ((prev: GameState) => GameState)) => {
    setValue((prev) => {
      const valueToSet = typeof newValue === 'function' ? newValue(prev) : newValue

      currentValueRef.current = valueToSet
      if (valueToSet !== prev) changeVersionRef.current += 1

      const uid = userIdRef.current
      if (isInitializedRef.current && uid) {
        const now = Date.now()
        const waited = now - lastPersistAttemptRef.current

        if (waited >= SAVE_MAX_WAIT_MS) {
          // Debounce-Obergrenze erreicht: jetzt wirklich speichern.
          if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current)
            saveTimeoutRef.current = null
          }
          lastPersistAttemptRef.current = now
          void saveToSupabase(currentValueRef.current, uid)
        } else {
          if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current)
          }

          saveTimeoutRef.current = setTimeout(() => {
            lastPersistAttemptRef.current = Date.now()
            void saveToSupabase(currentValueRef.current, uid)
          }, SAVE_DEBOUNCE_MS)
        }
      }

      return valueToSet
    })
  }, [saveToSupabase])

  const deleteValue = useCallback(async () => {
    // Einen Stand, der nicht gelesen werden konnte, löscht dieser Pfad nie.
    if (loadFailedRef.current) {
      console.warn('[Persistence] Refusing to delete a save that could not be loaded')
      return
    }

    clearLocalStorage()

    if (isDemoMode || !supabase) {
      setValue(defaultValue)
      currentValueRef.current = defaultValue
      return
    }

    if (!userId) return

    try {
      await supabase
        .from('game_states')
        .delete()
        .eq('user_id', userId)

      setValue(defaultValue)
      currentValueRef.current = defaultValue
    } catch (error) {
      console.error('[Persistence] Error deleting data:', error)
    }
  }, [userId, defaultValue])

  const saveImmediately = useCallback(async (): Promise<boolean> => {
    const uid = userIdRef.current
    if (!uid || !isInitializedRef.current) return false

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
      saveTimeoutRef.current = null
    }

    return await saveToSupabase(currentValueRef.current, uid)
  }, [saveToSupabase])

  const startOver = useCallback((): boolean => {
    if (!loadFailedRef.current || loadErrorRef.current !== 'corrupt') return false

    // Nur wenn der Hauptschlüssel noch genau die gesicherte Rohfassung enthält.
    try {
      const current = localStorage.getItem(STORAGE_KEY)
      if (current === null || !isCorruptCopyStored(current)) return false
    } catch {
      return false
    }

    loadFailedRef.current = false
    loadErrorRef.current = null
    setLoadError(null)
    setCorruptBackedUp(false)

    const uid = userIdRef.current
    if (uid && isInitializedRef.current) {
      lastPersistAttemptRef.current = Date.now()
      void saveToSupabase(currentValueRef.current, uid)
    }
    return true
  }, [saveToSupabase])

  const status = useMemo<PersistenceStatus>(() => ({
    loadError,
    canStartOver: loadError === 'corrupt' && corruptBackedUp,
    saveError,
    startOver,
  }), [loadError, corruptBackedUp, saveError, startOver])

  return [value, setValueAndPersist, deleteValue, isLoading, userId, saveImmediately, lastSaveTime, lastSeenAt, status]
}

export { getCurrentUser }

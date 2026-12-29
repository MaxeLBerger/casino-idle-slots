import { useEffect, useState, useRef, useCallback, useMemo } from 'react'
import { supabase, isDemoMode } from './supabase'
import { getCurrentUser, type UserInfo } from './auth'
import type { GameState } from '../types/game.types'
import { mergeWithDefaults, parseSave, serializeSave } from './storage/save-format'
import { fromGameStateRow, toGameStateRow, type LoadedRow } from './storage/supabase-row'
import { startTabLock, type TabLock, type TabRole } from './storage/tab-lock'
import { whenNoPendingAction } from './storage/pending-actions'

export type { UserInfo, TabRole }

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
/**
 * Der Stand, den der erste Import ersetzt hat. Wird von weiteren Importen nie
 * überschrieben, damit der ursprüngliche Stand nicht verloren geht.
 */
export const BEFORE_IMPORT_STORAGE_KEY = `${STORAGE_KEY}:before-import`
/** Der Stand, den der letzte Import ersetzt hat (ab dem zweiten Import). */
export const BEFORE_LAST_IMPORT_STORAGE_KEY = `${STORAGE_KEY}:before-import:last`
/** So lange wartet eine Übergabe an einen anderen Tab höchstens auf einen laufenden Spin. */
const HANDOVER_PENDING_WAIT_MS = 8000
const LEGACY_STORAGE_KEYS = ['casinoIdleSlots', 'casino-game-state']

/**
 * Warum das Laden fehlschlug: Stand unlesbar, Speicher/Backend nicht erreichbar
 * oder der Stand stammt aus einer neueren App-Version (dann bleibt er unberührt).
 */
export type LoadErrorKind = 'corrupt' | 'unavailable' | 'newer'

/** Ergebnis eines Imports. Bei allem außer `ok` ist der bisherige Stand unverändert. */
export type ImportOutcome = 'ok' | 'unsupported' | 'blocked' | 'load-blocked' | 'backup-failed' | 'failed'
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
  /** Rolle dieses Tabs: nur `leader` (oder `unsupported` ohne Web Locks) speichert. */
  tabRole: TabRole
  /** Übernimmt das Spiel in diesem Tab; lädt die Seite neu. */
  takeOverTab: () => Promise<void>
  /**
   * Ersetzt den lokalen Spielstand durch einen geprüften Import. Der bisherige
   * Rohwert liegt danach unter BEFORE_IMPORT_STORAGE_KEY (erster Import) bzw.
   * BEFORE_LAST_IMPORT_STORAGE_KEY. Bei `ok` speichert diese Sitzung nichts mehr;
   * der Aufrufer lädt die Seite neu. Einen Stand, der nicht geladen werden konnte,
   * ersetzt er nur, wenn dessen Rohfassung nachweislich gesichert ist.
   */
  importState: (state: GameState) => ImportOutcome
  /**
   * Obwohl dieser Tab führt, hat jemand anderes den Spielstand geschrieben (etwa ein
   * Tab mit einer älteren App-Version ohne Tab-Schutz).
   */
  foreignWrite: boolean
}

function isQuotaError(error: unknown): boolean {
  if (!(error instanceof DOMException)) return false
  return error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED' || error.code === 22
}

function saveToLocalStorage(data: GameState): SaveResult {
  try {
    localStorage.setItem(STORAGE_KEY, serializeSave(data, Date.now()))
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

  const parsed = parseSave(raw)
  if (!parsed.ok && parsed.reason === 'newer') {
    // Von einer neueren App-Version geschrieben: unberührt lassen, nicht als defekt ablegen.
    console.error(`[Persistence] Save has version ${parsed.version}, newer than this app; keeping it untouched`)
    return { status: 'error', reason: 'newer', backedUp: false }
  }
  if (!parsed.ok) {
    console.error('[Persistence] Save is not readable, keeping it untouched')
    return { status: 'error', reason: 'corrupt', backedUp: backUpCorruptSave(raw) }
  }

  rotateBackup(raw)
  return { status: 'ok', state: parsed.state, savedAt: parsed.savedAt ?? Date.now() }
}

function clearLocalStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
    for (const key of LEGACY_STORAGE_KEYS) localStorage.removeItem(key)
  } catch (error) {
    console.error('[Persistence] Error clearing localStorage:', error)
  }
}

/** Darf diese Sitzung jetzt speichern? Nur der führende Tab, nie nach einem Import. */
function mayWrite(lock: TabLock | null, imported: boolean): boolean {
  return !imported && lock !== null && lock.canWrite()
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
  const [tabRole, setTabRole] = useState<TabRole>('pending')
  const [foreignWrite, setForeignWrite] = useState(false)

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
  /** Tab-Schutz: solange er fehlt oder dieser Tab nicht führt, wird nicht geschrieben. */
  const tabLockRef = useRef<TabLock | null>(null)
  /** Nach einem Import schreibt diese Sitzung nichts mehr, bis die Seite neu lädt. */
  const importedRef = useRef(false)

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
    if (loadFailedRef.current || !mayWrite(tabLockRef.current, importedRef.current)) return false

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
          if (loadFailedRef.current || !mayWrite(tabLockRef.current, importedRef.current)) return false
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

      const { state: gameState, savedAt } = fromGameStateRow(data, defaultValue)

      return { status: 'ok', state: gameState, savedAt }
    } catch (error) {
      console.error('[Persistence] Exception while loading:', error)
      return { status: 'error', reason: 'unavailable', backedUp: false }
    }
  }, [defaultValue])

  /** Sichert sofort, falls sich etwas geändert hat (gesetzt im Effekt für pagehide). */
  const flushRef = useRef<() => void>(() => {})

  // Tab-Schutz vor dem Laden starten, damit kein Schreibversuch ohne Rolle läuft.
  useEffect(() => {
    const lock = startTabLock({
      onRoleChange: setTabRole,
      // Ein anderer Tab übernimmt: vorher den letzten Stand sichern.
      // Ein laufender Spin wird (begrenzt) abgewartet, damit nicht nur der Einsatz gesichert ist.
      onHandover: async () => {
        await whenNoPendingAction(HANDOVER_PENDING_WAIT_MS)
        flushRef.current()
      },
    })
    tabLockRef.current = lock
    setTabRole(lock.role())
    return () => {
      lock.dispose()
      tabLockRef.current = null
    }
  }, [])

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
    flushRef.current = flush

    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [saveToSupabase])

  // Wird dieser Tab führend (z. B. nach kurzem Warten auf den Lock), holt er
  // Änderungen nach, die bis dahin nicht gespeichert werden durften.
  useEffect(() => {
    if (tabRole === 'leader' && !isLoading) flushRef.current()
  }, [tabRole, isLoading])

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

  // Schreibt ein anderer Tab, obwohl dieser führt, hält er sich nicht an den
  // Tab-Schutz (z. B. ältere App-Version). Dann gewinnt der zuletzt Speichernde: warnen.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || event.newValue === null) return
      if (tabLockRef.current?.role() === 'leader') setForeignWrite(true)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const takeOverTab = useCallback(async () => {
    await tabLockRef.current?.takeOver()
  }, [])

  const importState = useCallback((state: GameState): ImportOutcome => {
    // Import gibt es nur für den lokalen Stand.
    if (!isDemoMode && supabase) return 'unsupported'
    if (!mayWrite(tabLockRef.current, importedRef.current)) return 'blocked'

    // Ein Stand, der nicht geladen werden konnte (neuere Version, unlesbar, Speicher
    // gesperrt), wird nur ersetzt, wenn seine Rohfassung nachweislich gesichert ist.
    if (loadFailedRef.current) {
      try {
        const current = localStorage.getItem(STORAGE_KEY)
        if (loadErrorRef.current !== 'corrupt' || current === null || !isCorruptCopyStored(current)) return 'load-blocked'
      } catch {
        return 'load-blocked'
      }
    }

    // Erst den neuesten eigenen Stand sichern, damit die Sicherung ihn enthält.
    flushRef.current()

    try {
      const current = localStorage.getItem(STORAGE_KEY)
      if (current !== null) {
        // Der erste ersetzte Stand bleibt für immer liegen, spätere rotieren im zweiten Platz.
        const slot = localStorage.getItem(BEFORE_IMPORT_STORAGE_KEY) === null ? BEFORE_IMPORT_STORAGE_KEY : BEFORE_LAST_IMPORT_STORAGE_KEY
        localStorage.setItem(slot, current)
        if (localStorage.getItem(slot) !== current) return 'backup-failed'
      }
    } catch (error) {
      console.error('[Persistence] Could not back up the current save before import:', error)
      return 'backup-failed'
    }

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
      saveTimeoutRef.current = null
    }
    try {
      // savedAt = jetzt: ein Import bringt keinen Offline-Ertrag für die Zeit seit dem Export.
      localStorage.setItem(STORAGE_KEY, serializeSave(state, Date.now()))
    } catch (error) {
      console.error('[Persistence] Could not write imported save:', error)
      return 'failed'
    }
    importedRef.current = true
    return 'ok'
  }, [])

  const status = useMemo<PersistenceStatus>(() => ({
    loadError,
    canStartOver: loadError === 'corrupt' && corruptBackedUp,
    saveError,
    startOver,
    tabRole,
    takeOverTab,
    importState,
    foreignWrite,
  }), [loadError, corruptBackedUp, saveError, startOver, tabRole, takeOverTab, importState, foreignWrite])

  return [value, setValueAndPersist, deleteValue, isLoading, userId, saveImmediately, lastSaveTime, lastSeenAt, status]
}

export { getCurrentUser }

/**
 * Bittet den Browser, den Speicher dieser Seite nicht bei Platzmangel zu räumen.
 * Nur auf eine Aktion des Spielers hin aufrufen: Firefox fragt dabei nach.
 */
export function requestPersistentStorage(): void {
  try {
    const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined
    if (storage && typeof storage.persist === 'function') void storage.persist().catch(() => {})
  } catch {
    // Ohne diese Schnittstelle bleibt es beim normalen Speicher.
  }
}

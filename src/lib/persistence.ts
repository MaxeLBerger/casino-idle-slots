import { useEffect, useState, useRef, useCallback } from 'react'
import { supabase, isDemoMode } from './supabase'
import { getCurrentUser, type UserInfo } from './auth'

export type { UserInfo }

// Im Demo-Modus (keine Supabase-Konfiguration) läuft die Persistenz komplett
// über localStorage. Vorher war der Demo-Pfad ein No-Op mit `return true`, d. h.
// es wurde überhaupt nichts gespeichert und jeder Reload hat den Fortschritt
// gelöscht.

const SAVE_DEBOUNCE_MS = 1000
const AUTO_SAVE_INTERVAL_MS = 30000
/**
 * Obergrenze für den Debounce. Das Idle-Einkommen ändert den State im
 * Sekundentakt und würde einen reinen Debounce dauerhaft zurücksetzen — ohne
 * dieses Limit hätte nur noch der 30-Sekunden-Autosave gespeichert.
 */
const SAVE_MAX_WAIT_MS = 5000

const STORAGE_KEY = 'casino-idle-slots:v1'
const LEGACY_STORAGE_KEYS = ['casinoIdleSlots', 'casino-game-state']

interface StoredSave<T> {
  version: number
  savedAt: number
  state: T
}

/**
 * Führt einen geladenen Save mit den Defaults zusammen. Neue Felder aus späteren
 * Versionen bekommen so ihren Default statt `undefined` zu sein.
 */
function mergeWithDefaults<T extends Record<string, any>>(defaults: T, loaded: Partial<T> | null): T {
  if (!loaded) return defaults

  const merged: Record<string, any> = { ...defaults, ...loaded }

  // Verschachtelte Objekte einzeln mergen, damit fehlende Unterfelder ergänzt werden.
  for (const key of ['preferences', 'eventTokenBalances', 'dailyChallengeBaseline', 'achievementProgress'] as const) {
    if (defaults[key] && typeof defaults[key] === 'object') {
      merged[key] = { ...(defaults[key] as object), ...((loaded[key] as object) ?? {}) }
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

  return merged as T
}

function saveToLocalStorage<T>(data: T): boolean {
  try {
    const payload: StoredSave<T> = { version: 1, savedAt: Date.now(), state: data }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    return true
  } catch (error) {
    console.error('[Persistence] Error saving to localStorage:', error)
    return false
  }
}

function loadFromLocalStorage<T>(): { state: Partial<T>; savedAt: number } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null

    const parsed = JSON.parse(raw) as StoredSave<T>
    if (!parsed || typeof parsed !== 'object' || !parsed.state) return null

    return { state: parsed.state, savedAt: parsed.savedAt ?? Date.now() }
  } catch (error) {
    console.error('[Persistence] Error loading from localStorage:', error)
    return null
  }
}

function clearLocalStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
    for (const key of LEGACY_STORAGE_KEYS) localStorage.removeItem(key)
  } catch (error) {
    console.error('[Persistence] Error clearing localStorage:', error)
  }
}

export function useSupabaseGameState<T extends Record<string, any>>(
  defaultValue: T
): [
  value: T,
  setValue: (newValue: T | ((prev: T) => T)) => void,
  deleteValue: () => Promise<void>,
  isLoading: boolean,
  userId: string | null,
  saveImmediately: () => Promise<boolean>,
  lastSaveTime: number,
  /** Zeitpunkt des letzten Speicherns aus dem geladenen Save — Basis für Offline-Einkommen. */
  lastSeenAt: number
] {
  const [value, setValue] = useState<T>(defaultValue)
  const [isLoading, setIsLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)
  const [lastSaveTime, setLastSaveTime] = useState<number>(Date.now())
  const [lastSeenAt, setLastSeenAt] = useState<number>(0)

  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const autoSaveIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const currentValueRef = useRef<T>(defaultValue)
  const isInitializedRef = useRef(false)
  const isSavingRef = useRef(false)
  const userIdRef = useRef<string | null>(null)
  const lastPersistAttemptRef = useRef<number>(0)

  const saveToSupabase = useCallback(async (data: T, uid: string): Promise<boolean> => {
    // Demo-Modus: lokal speichern statt in die Cloud.
    if (isDemoMode) {
      const ok = saveToLocalStorage(data)
      if (ok) setLastSaveTime(Date.now())
      return ok
    }

    if (isSavingRef.current) return false
    isSavingRef.current = true

    try {
      const gameStateData = {
        user_id: uid,
        coins: data.coins || 0,
        diamonds: data.diamonds || 0,
        level: data.level || 1,
        experience: data.experience || 0,
        prestige_points: data.prestigePoints || 0,
        prestige_level: data.prestigeLevel || 0,
        prestige_rank: data.prestigeRank || 'bronze',
        unlocked_slot_machines: data.unlockedSlotMachines || [0],
        // Die Tabelle hat feste Spalten — zusätzliche Felder reisen in den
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
          date: data.dailyChallengeDate || new Date().toISOString().split('T')[0],
          progress: data.dailyChallengeProgress || 0,
          completed: data.dailyChallengeCompleted || false,
          claimed: data.dailyChallengeClaimed || false,
          baseline: data.dailyChallengeBaseline || { spins: 0, wins: 0, earnings: 0 }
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
        last_login_date: data.lastLoginDate || new Date().toISOString().split('T')[0],
        login_streak: data.loginStreak || 1,
        last_spin_at: data.spinHistory?.[0]?.timestamp ? new Date(data.spinHistory[0].timestamp).toISOString() : null
      }

      const { error } = await supabase!
        .from('game_states')
        .upsert(gameStateData, {
          onConflict: 'user_id'
        })

      if (error) {
        console.error('[Persistence] Error saving to Supabase:', error)
        return false
      }

      setLastSaveTime(Date.now())
      return true
    } catch (error) {
      console.error('[Persistence] Exception while saving:', error)
      return false
    } finally {
      isSavingRef.current = false
    }
  }, [])

  const loadFromSupabase = useCallback(async (uid: string): Promise<{ state: T; savedAt: number } | null> => {
    // Demo-Modus: aus localStorage laden.
    if (isDemoMode) {
      const local = loadFromLocalStorage<T>()
      if (!local) return null
      return { state: mergeWithDefaults(defaultValue, local.state), savedAt: local.savedAt }
    }

    try {
      const { data, error} = await supabase!
        .from('game_states')
        .select('*')
        .eq('user_id', uid)
        .single()

      if (error) {
        if (error.code === 'PGRST116') {
          return null
        }
        console.error('[Persistence] Error loading from Supabase:', error)
        return null
      }

      if (!data) return null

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
        loginStreak: data.login_streak || 0,
        lastTimestamp: savedAt
      } as unknown as Partial<T>)

      return { state: gameState, savedAt }
    } catch (error) {
      console.error('[Persistence] Exception while loading:', error)
      return null
    }
  }, [defaultValue])

  useEffect(() => {
    let mounted = true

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
          const saved = await loadFromSupabase(uid)
          if (saved) {
            initial = saved.state
            seenAt = saved.savedAt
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

    initialize()

    return () => {
      mounted = false
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
      if (autoSaveIntervalRef.current) clearInterval(autoSaveIntervalRef.current)
    }
  }, [defaultValue, loadFromSupabase])

  useEffect(() => {
    if (!userId || !isInitializedRef.current) return

    autoSaveIntervalRef.current = setInterval(() => {
      if (currentValueRef.current) {
        saveToSupabase(currentValueRef.current, userId)
      }
    }, AUTO_SAVE_INTERVAL_MS)

    return () => {
      if (autoSaveIntervalRef.current) {
        clearInterval(autoSaveIntervalRef.current)
      }
    }
  }, [userId, saveToSupabase])

  // Beim Schließen des Tabs bzw. beim Wechsel in den Hintergrund sofort sichern,
  // damit der Offline-Zeitstempel stimmt und nichts verloren geht.
  useEffect(() => {
    const flush = () => {
      const uid = userIdRef.current
      if (!uid || !isInitializedRef.current) return
      if (isDemoMode) {
        saveToLocalStorage(currentValueRef.current)
      } else {
        saveToSupabase(currentValueRef.current, uid)
      }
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

  const setValueAndPersist = useCallback((newValue: T | ((prev: T) => T)) => {
    setValue((prev) => {
      const valueToSet = typeof newValue === 'function'
        ? (newValue as (prev: T) => T)(prev)
        : newValue

      currentValueRef.current = valueToSet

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
          saveToSupabase(currentValueRef.current, uid)
        } else {
          if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current)
          }

          saveTimeoutRef.current = setTimeout(() => {
            lastPersistAttemptRef.current = Date.now()
            saveToSupabase(currentValueRef.current, uid)
          }, SAVE_DEBOUNCE_MS)
        }
      }

      return valueToSet
    })
  }, [saveToSupabase])

  const deleteValue = useCallback(async () => {
    clearLocalStorage()

    if (isDemoMode) {
      setValue(defaultValue)
      currentValueRef.current = defaultValue
      return
    }

    if (!userId) return

    try {
      await supabase!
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

  return [value, setValueAndPersist, deleteValue, isLoading, userId, saveImmediately, lastSaveTime, lastSeenAt]
}

export async function migrateLocalDataToUser(): Promise<boolean> {
  console.log('[Persistence] Migration not needed for Supabase')
  return false
}

export { getCurrentUser }

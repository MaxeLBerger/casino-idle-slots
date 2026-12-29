/**
 * Tab-Schutz: nur ein Tab je Browser-Profil speichert den Spielstand.
 *
 * Der führende Tab hält einen Web Lock. Der Browser gibt ihn frei, sobald der Tab
 * geschlossen wird oder abstürzt; ein Tab bleibt also nie dauerhaft gesperrt. Ein
 * weiterer Tab wird Zuschauer: er speichert nicht und bietet "Hier weiterspielen"
 * an. Die Übernahme bittet den führenden Tab per BroadcastChannel, zu sichern und
 * loszulassen, und lädt dann neu. Antwortet er nicht (eingefroren), nimmt der neu
 * geladene Tab den Lock mit `steal` an sich.
 *
 * Zusätzlich steht im localStorage, welcher Tab zuletzt führend wurde. Ein Tab,
 * dem der Lock gerade genommen wurde, das aber noch nicht verarbeitet hat, sieht
 * dort eine fremde Kennung und schreibt nicht mehr.
 *
 * Ohne Web Locks (sehr alte Browser, unsicherer Kontext) bleibt alles wie vorher:
 * jeder Tab speichert.
 */

export type TabRole = 'pending' | 'leader' | 'follower' | 'unsupported'

export const TAB_LOCK_NAME = 'casino-idle-slots:leader'
export const TAB_CHANNEL_NAME = 'casino-idle-slots:tabs'
/** Kennung des zuletzt führenden Tabs (localStorage). */
export const LEADER_TOKEN_KEY = 'casino-idle-slots:leader'
/** Merkt sich über das Neuladen hinweg, dass dieser Tab übernehmen will (sessionStorage). */
export const TAKEOVER_FLAG_KEY = 'casino-idle-slots:takeover'
/** So lange wartet ein übernehmender Tab auf eine erste Antwort des führenden. */
const HANDOVER_ACK_TIMEOUT_MS = 1500
/** Hat der führende Tab geantwortet, so lange auf "fertig gesichert" (z. B. laufender Spin). */
const HANDOVER_RELEASE_TIMEOUT_MS = 10_000

type Message = { type: 'handover-request' } | { type: 'handover-ack' } | { type: 'released' }

export interface TabLockOptions {
  onRoleChange: (role: TabRole) => void
  /**
   * Wird vor der Übergabe an einen anderen Tab aufgerufen: den letzten Stand
   * sichern. Darf (begrenzt) warten, etwa auf einen laufenden Spin; solange
   * bleibt dieser Tab führend und darf schreiben.
   */
  onHandover: () => void | Promise<void>
  /** Für Tests; Standard ist `navigator.locks`. */
  locks?: LockManager | null
  /** Für Tests; Standard ist ein echter BroadcastChannel. */
  createChannel?: (name: string) => BroadcastChannel | null
  /** Für Tests; Standard ist `location.reload()`. */
  reload?: () => void
}

export interface TabLock {
  role: () => TabRole
  /** Darf dieser Tab jetzt in den gemeinsamen Speicher schreiben? */
  canWrite: () => boolean
  /** Übernimmt das Spiel in diesem Tab. Endet mit einem Neuladen. */
  takeOver: () => Promise<void>
  dispose: () => void
}

function defaultLocks(): LockManager | null {
  if (typeof navigator === 'undefined' || !('locks' in navigator)) return null
  return navigator.locks ?? null
}

function defaultChannel(name: string): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null
  try {
    return new BroadcastChannel(name)
  } catch {
    return null
  }
}

function newTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function startTabLock(options: TabLockOptions): TabLock {
  const locks = options.locks === undefined ? defaultLocks() : options.locks
  const reload = options.reload ?? (() => window.location.reload())
  const tabId = newTabId()

  let role: TabRole = locks ? 'pending' : 'unsupported'
  let disposed = false
  let release: (() => void) | null = null
  /** Konnte die Kennung nicht geschrieben werden, wird sie nicht geprüft. */
  let tokenUnchecked = false

  const setRole = (next: TabRole) => {
    if (role === next || disposed) return
    role = next
    options.onRoleChange(next)
  }

  const channel = locks ? (options.createChannel ?? defaultChannel)(TAB_CHANNEL_NAME) : null

  const becomeFollower = () => {
    setRole('follower')
    const free = release
    release = null
    free?.()
  }

  /** Lock-Fehler, die keine Übernahme sind (z. B. SecurityError): wie ohne Web Locks. */
  const giveUpLocking = () => {
    setRole('unsupported')
    const free = release
    release = null
    free?.()
  }

  if (locks) {
    let steal = false
    try {
      steal = sessionStorage.getItem(TAKEOVER_FLAG_KEY) === '1'
      sessionStorage.removeItem(TAKEOVER_FLAG_KEY)
    } catch {
      // Ohne sessionStorage keine erzwungene Übernahme; normaler Versuch reicht.
    }

    const lockOptions: LockOptions = steal ? { steal: true } : { ifAvailable: true }
    let request: Promise<unknown>
    try {
      request = locks.request(TAB_LOCK_NAME, lockOptions, (lock) => {
        if (!lock || disposed) {
          setRole('follower')
          return undefined
        }
        try {
          localStorage.setItem(LEADER_TOKEN_KEY, tabId)
        } catch {
          tokenUnchecked = true
        }
        setRole('leader')
        // Der Lock bleibt gehalten, bis die Seite geht oder ihn abgibt.
        return new Promise<void>(resolve => {
          release = resolve
          if (disposed) resolve()
        })
      })
    } catch (error) {
      request = Promise.reject(error instanceof Error ? error : new Error(String(error)))
    }
    request.catch((error: unknown) => {
      // AbortError: ein anderer Tab hat übernommen. Alles andere heißt, dass Locks
      // hier nicht funktionieren; dann nie aussperren, sondern speichern wie bisher.
      const name = typeof error === 'object' && error !== null && 'name' in error ? error.name : null
      if (name === 'AbortError') becomeFollower()
      else giveUpLocking()
    })
  }

  let handingOver = false
  const onMessage = (event: MessageEvent<Message>) => {
    if (event.data?.type !== 'handover-request' || role !== 'leader' || handingOver) return
    handingOver = true
    channel?.postMessage({ type: 'handover-ack' } satisfies Message)
    void Promise.resolve()
      .then(() => options.onHandover())
      .catch(() => {})
      .finally(() => {
        handingOver = false
        if (role === 'leader') becomeFollower()
        channel?.postMessage({ type: 'released' } satisfies Message)
      })
  }
  channel?.addEventListener('message', onMessage)

  const canWrite = () => {
    if (role === 'unsupported') return true
    if (role !== 'leader') return false
    if (tokenUnchecked) return true
    try {
      const owner = localStorage.getItem(LEADER_TOKEN_KEY)
      return owner === null || owner === tabId
    } catch {
      return true
    }
  }

  const takeOver = async () => {
    if (!locks) return
    // Erst den führenden Tab sichern lassen, dann neu laden. Antwortet niemand
    // (geschlossen, abgestürzt, eingefroren), geht es nach der Wartezeit weiter.
    await new Promise<void>(resolve => {
      let timer = setTimeout(done, HANDOVER_ACK_TIMEOUT_MS)
      function onReleased(event: MessageEvent<Message>) {
        if (event.data?.type === 'released') done()
        if (event.data?.type === 'handover-ack') {
          clearTimeout(timer)
          timer = setTimeout(done, HANDOVER_RELEASE_TIMEOUT_MS)
        }
      }
      function done() {
        clearTimeout(timer)
        channel?.removeEventListener('message', onReleased)
        resolve()
      }
      if (!channel) return done()
      channel.addEventListener('message', onReleased)
      channel.postMessage({ type: 'handover-request' } satisfies Message)
    })
    try {
      sessionStorage.setItem(TAKEOVER_FLAG_KEY, '1')
    } catch {
      // Dann eben ohne `steal`: ist der andere Tab weg, klappt es trotzdem.
    }
    reload()
  }

  const dispose = () => {
    disposed = true
    channel?.removeEventListener('message', onMessage)
    channel?.close()
    const free = release
    release = null
    free?.()
  }

  return { role: () => role, canWrite, takeOver, dispose }
}

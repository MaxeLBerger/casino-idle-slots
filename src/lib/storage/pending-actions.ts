/**
 * Aktionen, deren Ergebnis erst später in den Spielstand kommt (ein Spin: Einsatz
 * sofort, Gewinn nach dem Landen der Walzen). Gibt ein Tab das Spiel an einen
 * anderen ab, wartet er begrenzt darauf, damit nicht nur der Einsatz gesichert ist.
 */

let active = 0
const waiters = new Set<() => void>()

/** Markiert eine laufende Aktion; die zurückgegebene Funktion beendet sie (mehrfach aufrufbar). */
export function beginPendingAction(): () => void {
  active += 1
  let ended = false
  return () => {
    if (ended) return
    ended = true
    active -= 1
    if (active > 0) return
    const done = [...waiters]
    waiters.clear()
    done.forEach(resolve => resolve())
  }
}

/** Erfüllt sich, sobald keine Aktion mehr läuft, spätestens nach `timeoutMs`. */
export function whenNoPendingAction(timeoutMs: number): Promise<void> {
  if (active === 0) return Promise.resolve()
  return new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer)
      waiters.delete(finish)
      resolve()
    }
    const timer = setTimeout(finish, timeoutMs)
    waiters.add(finish)
  })
}

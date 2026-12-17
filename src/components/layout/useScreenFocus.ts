import { useEffect, type RefObject } from 'react'
import type { GameScreen } from '@/types/navigation.types'

const APP_TITLE = 'Casino Idle Slots'

/**
 * Nach jedem Screenwechsel: Fokus auf die Überschrift des Screens (sonst läge er auf `body`) und
 * ihr Text als Dokumenttitel. Nachgeladene Screens haben die Überschrift erst später.
 */
export function useScreenFocus(main: RefObject<HTMLElement | null>, screen: GameScreen) {
  useEffect(() => {
    const root = main.current
    if (!root) return

    const apply = () => {
      const heading = root.querySelector('h1')
      if (!heading) return false
      document.title = `${heading.textContent} | ${APP_TITLE}`
      // Ein offener Dialog behält den Fokus.
      if (!document.activeElement?.closest('[role="dialog"]')) {
        heading.tabIndex = -1
        heading.focus({ preventScroll: true })
      }
      return true
    }

    if (apply()) return
    const observer = new MutationObserver(() => {
      if (apply()) observer.disconnect()
    })
    observer.observe(root, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [main, screen])
}

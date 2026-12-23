import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

import { GameButton } from '@/components/game/GameButton'
import { cn } from '@/lib/utils'

/** So lange muss der Knopf gehalten werden. Kurz genug zum Durchhalten, zu lang für einen Fehltipp. */
export const HOLD_MS = 1200

interface HoldToConfirmProps {
  /** Beschriftung, z. B. "Gedrückt halten: Prestige". */
  label: ReactNode
  /** Läuft genau einmal, wenn lang genug gehalten wurde. */
  onConfirm: () => void
  /** Aktivierung ohne Halten (Sprachausgabe, Schaltersteuerung): der Aufrufer fragt dann extra nach. */
  onAssistiveActivate: () => void
  disabled?: boolean
  /** Beschriftung des gesperrten Knopfs. */
  disabledLabel?: ReactNode
  /** Zeile unter dem Knopf (was neu dazukommt); ein Fehlversuch ersetzt sie durch die Bedienhilfe. */
  footnote?: ReactNode
  className?: string
}

const isHoldKey = (key: string) => key === 'Enter' || key === ' '

/**
 * Bestätigen durch Gedrückthalten (Maus, Finger, Enter oder Leertaste). Ein kurzer Tipp löst nichts
 * aus, sondern erklärt die Bedienung. Eine Aktivierung ohne Zeigerdruck und ohne Taste (`click` mit
 * `detail === 0`, so melden Sprachausgaben) geht den Weg über `onAssistiveActivate`.
 */
export function HoldToConfirm({
  label,
  onConfirm,
  onAssistiveActivate,
  disabled = false,
  disabledLabel,
  footnote,
  className,
}: HoldToConfirmProps) {
  const [holding, setHolding] = useState(false)
  const [hint, setHint] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hintId = useId()

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setHolding(false)
  }, [])

  useEffect(() => stop, [stop])

  const start = () => {
    if (disabled || timer.current) return
    setHint('')
    setHolding(true)
    timer.current = setTimeout(() => {
      timer.current = null
      setHolding(false)
      onConfirm()
    }, HOLD_MS)
  }

  /** Loslassen vor Ablauf: nichts passiert, die Bedienung wird erklärt. */
  const release = (via: 'pointer' | 'key') => {
    if (!timer.current) return
    stop()
    setHint(
      via === 'key'
        ? 'Zu kurz. Halte Enter oder die Leertaste, bis die Leiste voll ist.'
        : 'Zu kurz. Halte den Knopf gedrückt, bis die Leiste voll ist.',
    )
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!isHoldKey(event.key)) return
    // Sonst löst der Browser zusätzlich ein click aus.
    event.preventDefault()
    if (!event.repeat) start()
  }

  const onKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!isHoldKey(event.key)) return
    event.preventDefault()
    release('key')
  }

  const progress = holding ? 100 : 0

  return (
    <div className={className}>
      <button
        type="button"
        // aria-disabled statt disabled: der gesperrte Knopf bleibt fokussierbar und erklärt sich.
        aria-disabled={disabled || undefined}
        aria-describedby={hintId}
        className={cn(
          'relative block min-h-14 w-full touch-manipulation select-none overflow-hidden rounded-xl border-2 border-primary bg-gold-500/25 font-display text-xl font-bold text-foreground [-webkit-touch-callout:none]',
          disabled && 'border-border bg-card text-muted-foreground',
        )}
        onPointerDown={(event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return
          start()
        }}
        onPointerUp={() => release('pointer')}
        onPointerCancel={() => release('pointer')}
        onPointerLeave={() => release('pointer')}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={() => {
          if (timer.current) stop()
        }}
        onClick={(event) => {
          // detail 0: weder Maus noch Finger noch Taste (Tasten sind oben abgefangen).
          if (event.detail === 0 && !disabled) onAssistiveActivate()
        }}
      >
        <span className="flex min-h-14 items-center justify-center px-4">{disabled ? (disabledLabel ?? label) : label}</span>
        {!disabled && (
          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center bg-primary px-4 text-primary-foreground"
            style={{
              clipPath: `inset(0 ${100 - progress}% 0 0)`,
              transition: holding ? `clip-path ${HOLD_MS}ms linear` : 'clip-path 150ms ease-out',
            }}
          >
            {label}
          </span>
        )}
      </button>
      <span id={hintId} className="sr-only">
        {`Gedrückt halten, ${String(HOLD_MS / 1000).replace('.', ',')} Sekunden, mit Maus, Finger, Enter oder Leertaste. Mit Sprachausgabe einfach aktivieren: danach folgt eine Bestätigungsfrage.`}
      </span>
      <div role="status" className="mt-2 text-center text-sm text-muted-foreground">
        {hint ? (
          <>
            <p>{hint}</p>
            <GameButton variant="link" onClick={onAssistiveActivate}>
              Stattdessen mit Bestätigungsfrage fortfahren
            </GameButton>
          </>
        ) : (
          footnote
        )}
      </div>
    </div>
  )
}

import { useId, type ReactNode } from 'react'

import { AssetImage } from '@/components/ui/asset-image'
import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants'
import { cn, formatHudNumber, formatNumber } from '@/lib/utils'

const CURRENCIES = {
  coins: { icon: CURRENCY_ICON_ASSETS.coins, label: 'Coins', tone: 'text-primary' },
  prestigePoints: { icon: CURRENCY_ICON_ASSETS.prestigePoints, label: 'Prestige-Punkte', tone: 'text-prestige-400' },
  diamonds: { icon: CURRENCY_ICON_ASSETS.diamonds, label: 'Diamanten', tone: 'text-diamond-400' },
} as const

const SIZES = {
  /** Kompakt, wächst ab `sm`. */
  sm: { pill: 'gap-1 px-2 py-1 sm:px-3', icon: 'w-5 h-5 sm:w-6 sm:h-6', text: 'text-xs sm:text-sm', suffix: '' },
  /** Guthaben-Zeile in Screens. */
  lg: { pill: 'min-h-11 gap-2 px-3 py-2', icon: 'w-6 h-6', text: 'text-base', suffix: '' },
  /**
   * Kopfleiste (Mockup A): Kachel in voller Breite des Knopfs, Werte voll bis 99.999.
   * Wird es eng, rutscht der Zusatz ("+198/s") unter den Wert statt überzustehen.
   */
  hud: {
    pill: 'h-11 w-full min-w-0 gap-1 rounded-xl px-1.5 min-[360px]:gap-1.5 min-[360px]:px-2 sm:px-3',
    icon: 'w-4 h-4 min-[360px]:w-5 min-[360px]:h-5 sm:w-6 sm:h-6',
    text: 'text-sm',
    suffix: 'text-xs',
  },
} as const

interface CurrencyPillProps {
  currency: keyof typeof CURRENCIES
  value: number
  /** Zusatz hinter dem Wert, z. B. "+198/s". */
  suffix?: ReactNode
  /**
   * Der Zusatz für Screenreader ("198 Coins pro Sekunde"). Am Knopf wird er Beschreibung statt
   * Teil des Namens, der Name bleibt "48.750 Coins".
   */
  suffixLabel?: string
  /** Mit Klick wird die Pille ein Knopf mit mindestens 44 x 44 px Trefferfläche. */
  onClick?: () => void
  size?: keyof typeof SIZES
  className?: string
}

/** Währung mit Symbol und Wert, der Wert immer einzeilig. */
export function CurrencyPill({ currency, value, suffix, suffixLabel, onClick, size = 'sm', className }: CurrencyPillProps) {
  const suffixId = useId()
  const { icon, label, tone } = CURRENCIES[currency]
  const s = SIZES[size]
  const hud = size === 'hud'
  const text = hud ? formatHudNumber(value) : formatNumber(value)

  const valueText = (
    <span className={cn('whitespace-nowrap font-bold', tone, s.text)}>
      {text}
      <span className="sr-only"> {label}</span>
    </span>
  )

  const pill = (
    <span
      className={cn(
        'flex shrink-0 items-center whitespace-nowrap rounded-full border border-border/50 bg-card/80 transition-colors',
        onClick && 'group-hover:bg-card',
        s.pill,
        !onClick && className,
      )}
    >
      <AssetImage src={icon} alt="" className={cn('shrink-0', s.icon)} />
      {hud ? (
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 leading-tight">
          {valueText}
          {suffix && (
            <span aria-hidden={suffixLabel ? true : undefined} className={cn('whitespace-nowrap text-muted-foreground', s.suffix)}>
              {suffix}
            </span>
          )}
        </span>
      ) : (
        <>
          {valueText}
          {suffix && <span className={cn('text-muted-foreground', s.text)}>{suffix}</span>}
        </>
      )}
    </span>
  )

  if (!onClick) return pill

  // Die sichtbare Pille bleibt kompakt, der Knopf darum hält die 44 px.
  const described = Boolean(suffix && suffixLabel)
  const button = (
    <button
      type="button"
      onClick={onClick}
      // Mit Beschreibung kommt der Name aus dem Inhalt ("48.750" + unsichtbar " Coins"; der Zusatz
      // ist aria-hidden). Ein aria-label daneben meldete axe, weil "+198/s" sichtbar nicht im Namen steht.
      aria-label={described ? undefined : `${text} ${label}`}
      aria-describedby={described ? suffixId : undefined}
      className={cn('group focus-inset flex min-h-11 min-w-11 shrink-0 items-center justify-center', className)}
    >
      {pill}
    </button>
  )
  if (!described) return button

  // Die Beschreibung steht versteckt neben dem Knopf, nicht in ihm: dort zählte sie zum Namen.
  return (
    <>
      {button}
      <span id={suffixId} hidden>
        {suffixLabel}
      </span>
    </>
  )
}

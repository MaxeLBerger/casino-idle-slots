import type { ReactNode } from 'react'

import { AssetImage } from '@/components/ui/asset-image'
import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants'
import { cn, formatNumber } from '@/lib/utils'

const CURRENCIES = {
  coins: { icon: CURRENCY_ICON_ASSETS.coins, label: 'Coins', tone: 'text-primary' },
  prestigePoints: { icon: CURRENCY_ICON_ASSETS.prestigePoints, label: 'Prestige-Punkte', tone: 'text-prestige-400' },
  diamonds: { icon: CURRENCY_ICON_ASSETS.diamonds, label: 'Diamanten', tone: 'text-diamond-400' },
} as const

const SIZES = {
  /** Kopfleiste: kompakt, wächst ab `sm`. */
  sm: { pill: 'gap-1 px-2 py-1 sm:px-3', icon: 'w-5 h-5 sm:w-6 sm:h-6', text: 'text-xs sm:text-sm' },
  /** Guthaben-Zeile in Screens. */
  lg: { pill: 'min-h-11 gap-2 px-3 py-2', icon: 'w-6 h-6', text: 'text-base' },
} as const

interface CurrencyPillProps {
  currency: keyof typeof CURRENCIES
  value: number
  /** Zusatz hinter dem Wert, z. B. "+198/s". */
  suffix?: ReactNode
  /** Mit Klick wird die Pille ein Knopf mit mindestens 44 x 44 px Trefferfläche. */
  onClick?: () => void
  size?: keyof typeof SIZES
  className?: string
}

/** Währung mit Symbol und Wert, immer einzeilig. */
export function CurrencyPill({ currency, value, suffix, onClick, size = 'sm', className }: CurrencyPillProps) {
  const { icon, label, tone } = CURRENCIES[currency]
  const s = SIZES[size]
  const text = formatNumber(value)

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
      <span className={cn('font-bold', tone, s.text)}>
        {text}
        <span className="sr-only"> {label}</span>
      </span>
      {suffix && <span className={cn('text-muted-foreground', s.text)}>{suffix}</span>}
    </span>
  )

  if (!onClick) return pill

  // Die sichtbare Pille bleibt kompakt, der Knopf darum hält die 44 px.
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${text} ${label}`}
      className={cn('group focus-inset flex min-h-11 min-w-11 shrink-0 items-center justify-center', className)}
    >
      {pill}
    </button>
  )
}

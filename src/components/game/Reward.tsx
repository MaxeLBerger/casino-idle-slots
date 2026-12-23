import { AssetImage } from '@/components/ui/asset-image'
import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants'
import { cn, formatAmount } from '@/lib/utils'

const NAMES = { coins: 'Coins', diamonds: 'Diamanten', prestigePoints: 'Prestigepunkte' } as const

interface RewardProps {
  currency: keyof typeof NAMES
  amount: number
  className?: string
}

/** Belohnung mit Symbol und ausgeschriebenem Betrag ("+1.500"). */
export function Reward({ currency, amount, className }: RewardProps) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-display text-xl leading-none font-bold', className)}>
      <AssetImage src={CURRENCY_ICON_ASSETS[currency]} alt="" className="size-6 object-contain" />+{formatAmount(amount)}
      <span className="sr-only"> {NAMES[currency]}</span>
    </span>
  )
}

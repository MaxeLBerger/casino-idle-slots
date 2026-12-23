import type { ReactNode } from 'react'
import { ArrowLeft } from '@phosphor-icons/react'

import { useNavigation } from '@/contexts/NavigationContext'
import { cn } from '@/lib/utils'
import { GameButton } from './GameButton'

const WIDTHS = {
  /** Lesespalte der meisten Screens. */
  default: 'max-w-2xl mx-auto',
  /** Volle Breite (Automat, Shop, Statistik bis Schritt 26). */
  full: '',
} as const

interface ScreenShellProps {
  children: ReactNode
  width?: keyof typeof WIDTHS
  /** Ohne Innenabstand, wenn der Screen einen randlosen Hintergrund mitbringt (Automat). */
  bare?: boolean
  className?: string
  innerClassName?: string
}

/**
 * Rahmen eines Screens unter der TopBar: der eigene Scroll-Container (`h-full overflow-y-auto`,
 * siehe MainLayout) und die Inhaltsspalte. Der Kopf kommt als `<ScreenHeader>` hinein.
 */
export function ScreenShell({ children, width = 'default', bare = false, className, innerClassName }: ScreenShellProps) {
  return (
    <div className={cn('h-full overflow-y-auto overscroll-contain', !bare && 'p-4 pb-24', className)}>
      {width === 'full' && !innerClassName ? children : <div className={cn(WIDTHS[width], innerClassName)}>{children}</div>}
    </div>
  )
}

interface ScreenHeaderProps {
  /** Wird zur `h1` des Screens: `useScreenFocus` fokussiert sie und setzt daraus den Seitentitel. */
  title?: ReactNode
  /** Symbol vor dem Titel; unter 360 px ausgeblendet, damit der Titel neben "Zurück" passt. */
  icon?: ReactNode
  subtitle?: ReactNode
  /** Optional rechts: Aktion oder Kennzahl (z. B. Guthaben, Hilfe). */
  action?: ReactNode
  /** Standard: `goBack()` der Navigation. */
  onBack?: () => void
  backLabel?: string
  /** Nur der Pfeil als quadratischer Knopf (Name bleibt per aria-label). */
  compactBack?: boolean
  /** `center`: Titel mittig zwischen Zurück und Aktion. */
  align?: 'start' | 'center'
  className?: string
}

/** Der eine Screen-Kopf: Zurück, Titel mit Untertitel, optional eine Aktion. */
export function ScreenHeader({
  title,
  icon,
  subtitle,
  action,
  onBack,
  backLabel = 'Zurück',
  compactBack = false,
  align = 'start',
  className,
}: ScreenHeaderProps) {
  const { goBack } = useNavigation()

  const back = (
    <GameButton
      variant="ghost"
      size={compactBack ? 'icon' : 'md'}
      onClick={onBack ?? goBack}
      aria-label={compactBack ? backLabel : undefined}
      className={cn('bg-snow/5 text-snow', !compactBack && 'gap-2 px-3 has-[>svg]:px-2.5')}
    >
      <ArrowLeft size={16} aria-hidden="true" />
      {!compactBack && backLabel}
    </GameButton>
  )

  const heading = title !== undefined && (
    <div className={cn('min-w-0', align === 'center' ? 'text-center' : 'flex-1')}>
      <h1
        className={cn(
          'text-[26px] min-[390px]:text-[32px] leading-none font-bold text-foreground flex items-center gap-2',
          align === 'center' && 'justify-center',
        )}
      >
        {icon && (
          <span aria-hidden="true" className="hidden min-[360px]:inline-flex shrink-0 text-primary">
            {icon}
          </span>
        )}
        {title}
      </h1>
      {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
    </div>
  )

  if (align === 'center') {
    return (
      <header className={cn('mb-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3', className)}>
        <div className="justify-self-start">{back}</div>
        {heading || <span />}
        <div className="justify-self-end">{action}</div>
      </header>
    )
  }

  return (
    <header className={cn('mb-6 flex items-center gap-3', className)}>
      {back}
      {heading}
      {action && <div className="ml-auto shrink-0">{action}</div>}
    </header>
  )
}

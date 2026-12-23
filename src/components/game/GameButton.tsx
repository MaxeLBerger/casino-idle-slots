import type { ComponentProps } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

/**
 * Der eine Knopf des Spiels. Gold ist die Hauptaktion, Violett die zweite, Ghost die leise.
 * Jede Größe hält mindestens 44 x 44 px Trefferfläche (`min-h-11`, `min-w-11`).
 */
const gameButtonVariants = cva(
  "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all disabled:pointer-events-none disabled:opacity-50 aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        gold: 'bg-primary font-display text-lg leading-none font-bold text-primary-foreground shadow-press hover:bg-gold-300 active:translate-y-[3px] active:shadow-press-down disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 disabled:shadow-none',
        violet: 'bg-secondary text-secondary-foreground shadow-press-violet hover:bg-secondary/90 active:translate-y-[3px] active:shadow-none',
        // Beim Darüberfahren bleibt der Text hell; weiß auf Cyan (früher) hatte nur 2,3:1 Kontrast.
        ghost: 'hover:bg-snow/10',
        outline: 'border bg-background shadow-xs hover:bg-input/50 dark:bg-input/30 dark:border-input',
        danger: 'bg-destructive text-snow shadow-xs hover:bg-destructive/90 dark:bg-destructive/60',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        md: 'h-11 px-4 py-2 has-[>svg]:px-3',
        lg: 'h-12 px-6 has-[>svg]:px-4',
        icon: 'size-11',
      },
    },
    defaultVariants: {
      variant: 'gold',
      size: 'md',
    },
  },
)

export type GameButtonProps = ComponentProps<'button'> &
  VariantProps<typeof gameButtonVariants> & {
    /** Rendert das Kind (z. B. einen Link) mit den Knopf-Klassen. */
    asChild?: boolean
  }

export function GameButton({ className, variant, size, asChild = false, type, ...props }: GameButtonProps) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      data-slot="button"
      // Ein Knopf ohne Typ würde in einem Formular absenden.
      type={asChild ? type : (type ?? 'button')}
      className={cn(gameButtonVariants({ variant, size }), className)}
      {...props}
    />
  )
}

import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

/**
 * Fläche für zusammengehörige Inhalte. Anders als der alte `card.tsx`-Grundstil erzwingt sie
 * weder eine Spalte noch 24 px Abstand zwischen den Kindern: Layout und Innenabstand bestimmt
 * der Inhalt (`p-4` ist der Standard).
 */
export function GameCard({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="game-card"
      className={cn('rounded-xl border bg-card p-4 text-card-foreground shadow-sm', className)}
      {...props}
    />
  )
}

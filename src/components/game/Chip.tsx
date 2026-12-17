import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

interface ChipProps extends ComponentProps<'button'> {
  /** Gewählt (z. B. der aktuelle Einsatz). Setzt `aria-pressed`. */
  selected?: boolean
  tone?: 'default' | 'danger'
}

/**
 * Runder Auswahl- oder Nebenknopf (Einsatz, "Neues Spiel"). Aussehen aus `.chip` in index.css,
 * dort auch die Mindesthöhe von 44 px.
 */
export function Chip({ selected, tone = 'default', className, type = 'button', ...props }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn('chip', selected && 'chip-active', tone === 'danger' && 'chip-danger', className)}
      {...props}
    />
  )
}

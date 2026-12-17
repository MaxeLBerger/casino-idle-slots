import type { ReactNode } from 'react'

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { GameButton } from './GameButton'

interface GameDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  /** Symbol vor dem Titel. */
  icon?: ReactNode
  /** Zeilenumbrüche im Text bleiben erhalten. */
  description?: ReactNode
  children?: ReactNode
  /** Knöpfe unten: unter `sm` untereinander (Hauptaktion oben), ab `sm` nebeneinander rechts. */
  actions?: ReactNode
  /** Alles mittig (Begrüßung, Belohnung). */
  centered?: boolean
  className?: string
}

/**
 * Dialog im Spiel-Theme. Fokusfalle, Escape und Rückgabe des Fokus übernimmt Radix; ein offener
 * Dialog behält den Fokus auch beim Screenwechsel (`useScreenFocus`).
 */
export function GameDialog({
  open,
  onOpenChange,
  title,
  icon,
  description,
  children,
  actions,
  centered = false,
  className,
}: GameDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Ohne Beschreibung kein Verweis darauf, sonst warnt Radix. */}
      <DialogContent className={cn('max-w-sm', centered && 'text-center', className)} {...(description ? {} : { 'aria-describedby': undefined })}>
        <DialogHeader>
          <DialogTitle className={cn('flex items-center gap-2 text-xl', centered ? 'justify-center' : 'pr-8')}>
            {icon && (
              <span aria-hidden="true" className="inline-flex shrink-0 text-primary">
                {icon}
              </span>
            )}
            {title}
          </DialogTitle>
          {description && <DialogDescription className="whitespace-pre-line">{description}</DialogDescription>}
        </DialogHeader>
        {children}
        {actions && <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{actions}</div>}
      </DialogContent>
    </Dialog>
  )
}

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  /** `danger` für Unumkehrbares (Zurücksetzen, Ersetzen). */
  tone?: 'default' | 'danger'
  onConfirm: () => void
}

/** Ersatz für `window.confirm`: Abbrechen steht im DOM zuerst und bekommt den Fokus. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Abbrechen',
  tone = 'default',
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <GameDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      actions={
        <>
          <GameButton variant="outline" onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </GameButton>
          <GameButton
            variant={tone === 'danger' ? 'danger' : 'gold'}
            onClick={() => {
              onOpenChange(false)
              onConfirm()
            }}
          >
            {confirmLabel}
          </GameButton>
        </>
      }
    />
  )
}

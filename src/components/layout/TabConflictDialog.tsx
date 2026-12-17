import { useState } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { GameButton } from '@/components/game/GameButton'
import { useGame } from '@/contexts/GameContext'

/**
 * Läuft das Spiel schon in einem anderen Tab, speichert dieser Tab nicht und
 * zeigt diesen Hinweis. Er lässt sich nicht wegklicken, bietet aber immer die
 * Übernahme an; ist der andere Tab geschlossen oder abgestürzt, klappt sie sofort.
 */
export function TabConflictDialog() {
  const { tabRole, takeOverTab } = useGame()
  const [busy, setBusy] = useState(false)

  const takeOver = () => {
    setBusy(true)
    void takeOverTab()
  }

  return (
    <DialogPrimitive.Root open={tabRole === 'follower'}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[100] bg-void/80" />
        <DialogPrimitive.Content
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
          className="bg-background fixed top-1/2 left-1/2 z-[100] grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-lg border p-6 text-center shadow-lg sm:max-w-sm"
        >
          <DialogPrimitive.Title className="text-lg font-semibold">
            Spiel läuft in einem anderen Tab
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-muted-foreground text-sm">
            Damit sich die Spielstände nicht gegenseitig überschreiben, wird hier nichts gespeichert.
            Spiel im anderen Tab weiter oder übernimm es hier; der andere Tab sichert dann und pausiert.
          </DialogPrimitive.Description>
          <GameButton onClick={takeOver} disabled={busy} className="w-full">
            {busy ? 'Wird übernommen …' : 'Hier weiterspielen'}
          </GameButton>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

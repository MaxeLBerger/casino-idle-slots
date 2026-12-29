import { lazy, Suspense, type ComponentType } from 'react'
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary'
import { toast } from 'sonner'
import { LoadFailure } from '@/components/LoadFailure'
import { useGame } from '@/contexts/GameContext'
import { useNavigation } from '@/contexts/NavigationContext'

class ChunkLoadError extends Error {}

/**
 * React.lazy mit schlichtem Ladehinweis. Fehlt der Chunk, bleibt das Spiel stehen (Stand im
 * Speicher, Kopfleiste) und bietet Neuladen an. Andere Fehler gehen an die äußere ErrorBoundary.
 * `onLeave` ersetzt das Zurück der Navigation (für Ansichten außerhalb des Screen-Stapels).
 */
export function lazyScreen<P extends object>(load: () => Promise<ComponentType<P>>, leaveLabel = 'Zurück') {
  const Screen = lazy(async () => {
    try {
      return { default: await load() }
    } catch (error) {
      throw new ChunkLoadError(String(error))
    }
  })

  return function LazyScreen({ onLeave, ...props }: P & { onLeave?: () => void }) {
    const { saveGame } = useGame()
    const { goBack } = useNavigation()

    const reload = () => {
      // Offline würde das Neuladen nur die Fehlerseite des Browsers zeigen.
      if (!navigator.onLine) {
        toast.error('Du bist offline. Neuladen geht, sobald die Verbindung wieder da ist.')
        return
      }
      void saveGame().finally(() => window.location.reload())
    }

    const Fallback = ({ error }: FallbackProps) => {
      if (!(error instanceof ChunkLoadError)) throw error
      return (
        <LoadFailure
          title="Dieser Bereich konnte nicht geladen werden"
          onReload={reload}
          onLeave={onLeave ?? goBack}
          leaveLabel={leaveLabel}
        />
      )
    }

    return (
      <ErrorBoundary fallbackRender={Fallback}>
        <Suspense fallback={<div className="h-full flex items-center justify-center text-slate-300">Wird geladen …</div>}>
          <Screen {...(props as P)} />
        </Suspense>
      </ErrorBoundary>
    )
  }
}

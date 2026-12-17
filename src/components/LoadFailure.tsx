import { GameButton } from './game/GameButton'

interface LoadFailureProps {
  title: string
  onReload: () => void
  /** Zweiter Weg ohne Neuladen, z. B. zurück zur Karte. */
  onLeave?: () => void
  leaveLabel?: string
}

/** Hinweis, wenn ein nachgeladener Programmteil fehlt (neue Version veröffentlicht oder offline). */
export function LoadFailure({ title, onReload, onLeave, leaveLabel }: LoadFailureProps) {
  return (
    <div role="alert" className="h-full min-h-64 flex items-center justify-center p-4 text-center">
      <div className="max-w-sm space-y-3">
        <h2 className="text-lg font-bold text-snow">{title}</h2>
        <p className="text-sm text-ink-300">
          Vielleicht bist du offline oder es gibt eine neue Version. Prüfe deine Verbindung und lade die Seite neu. Dein
          gespeicherter Spielstand bleibt erhalten.
        </p>
        <GameButton onClick={onReload} className="w-full">
          Neu laden
        </GameButton>
        {onLeave && (
          <GameButton onClick={onLeave} variant="outline" className="w-full">
            {leaveLabel}
          </GameButton>
        )}
      </div>
    </div>
  )
}

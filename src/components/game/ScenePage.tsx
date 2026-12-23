import type { ReactNode } from 'react'
import { ArrowLeft } from '@phosphor-icons/react'

import { AssetImage } from '@/components/ui/asset-image'
import { SCENES, type SceneId } from '@/constants/scene.constants'
import { useNavigation } from '@/contexts/NavigationContext'
import { cn } from '@/lib/utils'
import { ScreenShell } from './ScreenShell'

interface ScenePageProps {
  /** Welcher Raum oben zu sehen ist. */
  scene: SceneId
  /** Wird zur `h1` des Screens (siehe `useScreenFocus`). */
  title: string
  /** Eine Zeile unter dem Titel, meist die wichtigste Zahl der Seite. */
  note?: ReactNode
  /** Knopf oben rechts im Bild (44 px, Klasse `scene-button`). */
  action?: ReactNode
  /** Steht im Raum hinter dem Titel (der Avatar auf der Bühne). Macht den Kopf höher. */
  stage?: ReactNode
  /** Inhalt ohne seitlichen Abstand, für randlose Reihen. */
  flush?: boolean
  className?: string
  children: ReactNode
}

/** Nebenscreen in der Stadt: oben der gemalte Raum mit Zurück und Titel, darunter der Inhalt. */
export function ScenePage({ scene, title, note, action, stage, flush = false, className, children }: ScenePageProps) {
  const { goBack } = useNavigation()
  const { image, focus } = SCENES[scene]

  return (
    <ScreenShell bare width="full">
      <div className="scene-page">
        <header className={cn('scene', stage !== undefined && 'scene-tall')}>
          <AssetImage src={image} alt="" draggable={false} className="scene-image" style={{ objectPosition: focus }} />
          {stage}
          <button type="button" onClick={goBack} aria-label="Zurück" className="scene-button left-2.5">
            <ArrowLeft size={20} weight="bold" aria-hidden="true" />
          </button>
          <div className="scene-title">
            <h1>{title}</h1>
            {note && <p>{note}</p>}
          </div>
          {action}
        </header>
        <div className={cn('scene-body', !flush && 'px-4', className)}>{children}</div>
      </div>
    </ScreenShell>
  )
}

import { useState } from 'react'
import { Question, Warning } from '@phosphor-icons/react'

import { ConfirmDialog, GameDialog } from '@/components/game/GameDialog'
import { GameButton } from '@/components/game/GameButton'
import { ScenePage } from '@/components/game/ScenePage'
import { AssetImage } from '@/components/ui/asset-image'
import { Progress } from '@/components/ui/progress'
import { GAME_CONFIG, PRESTIGE_RANK_ASSETS } from '@/constants/game.constants'
import { useGame } from '@/contexts/GameContext'
import { useNavigation } from '@/contexts/NavigationContext'
import { ACHIEVEMENTS } from '@/lib/achievements'
import {
  calculatePrestigeMultiplier,
  calculatePrestigeReward,
  calculatePrestigeStartingCoins,
  getNextMilestone,
  getPrestigeRank,
  getUnlockedMilestones,
} from '@/lib/prestige'
import { cn, formatDecimal } from '@/lib/utils'
import { HoldToConfirm } from './HoldToConfirm'

/** Die Rangreihe aus Mockup A: Schwellen in Prestigepunkten. */
const RANK_ROW = [0, 10, 25, 50] as const

const de = (value: number) => value.toLocaleString('de-DE')
const multiplierText = (value: number) => `×${formatDecimal(value, 2)}`

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

/**
 * VIP Lounge (Mockup A, Playbook Schritt 25). Zwei Zustände: Voraussetzung offen (Fortschritt
 * statt Nullwerte) und bereit (Belohnung, Vorher/Nachher, Bestätigen durch Gedrückthalten). Die
 * Rechnung bleibt bei `lib/prestige`, der Reset bei `handlePrestige`.
 */
export function PrestigeScreen() {
  const { gameState, handlePrestige, canPrestige } = useGame()
  const { goBack } = useNavigation()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  const points = gameState.prestigePoints ?? 0
  const earnings = gameState.totalEarnings ?? 0
  const requirement = GAME_CONFIG.PRESTIGE_EARNINGS_REQUIREMENT

  const reward = canPrestige ? calculatePrestigeReward(earnings) : 0
  const after = points + reward
  const multiplierNow = calculatePrestigeMultiplier(points)
  const multiplierAfter = calculatePrestigeMultiplier(after)
  const rank = getPrestigeRank(after)
  const nextRankThreshold = RANK_ROW.find((threshold) => threshold > after)
  const newlyUnlocked = getUnlockedMilestones(after).filter((milestone) => milestone.points > points)
  const nextMilestone = getNextMilestone(after)

  const confirm = () => {
    // Das Zurück übernimmt dieser eine Aufruf, nur bei Erfolg.
    if (handlePrestige()) goBack()
  }

  const achievementsKept =
    gameState.unlockedAchievements.length >= ACHIEVEMENTS.length ? 'alle' : String(gameState.unlockedAchievements.length)

  return (
    <ScenePage
      scene="lounge"
      title="VIP Lounge"
      note={canPrestige ? 'Bereit für Prestige' : 'Noch gesperrt'}
      className="gap-3 pb-0"
      action={
        <button type="button" aria-label="Hilfe zum Prestige" className="scene-button right-2.5" onClick={() => setHelpOpen(true)}>
          <Question size={22} weight="bold" aria-hidden="true" />
        </button>
      }
    >
      {canPrestige ? (
        <>
          <section className="panel grid grid-cols-2 items-center gap-3 p-4 text-center">
            <div>
              <p className="font-display text-6xl leading-none font-bold text-primary">+{reward}</p>
              <p className="mt-1.5 text-sm">
                {reward === 1 ? 'Prestigepunkt' : 'Prestigepunkte'}
                {points > 0 && <span className="block text-muted-foreground">danach {after} statt {points}</span>}
              </p>
            </div>
            <div className="border-l border-border">
              <p className="font-display text-xl leading-none font-bold text-muted-foreground">
                <span>{multiplierText(multiplierNow)}</span> <span aria-hidden="true">→</span>
                <span className="sr-only">auf</span>
              </p>
              <p className="mt-1 font-display text-4xl leading-none font-bold text-accent">{multiplierText(multiplierAfter)}</p>
              <p className="mt-1.5 text-sm">Personal-Einkommen</p>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3">
            <section className="lounge-list lounge-keep">
              <h2 className="text-2xl leading-none">Bleibt</h2>
              <dl className="grid gap-1.5">
                <Row label="Diamanten" value={de(gameState.diamonds ?? 0)} />
                <Row label="Level" value={String(gameState.level ?? 1)} />
                <Row label="Erfolge" value={achievementsKept} />
              </dl>
            </section>
            <section className="lounge-list lounge-reset">
              <h2 className="text-2xl leading-none">Startet neu</h2>
              <dl className="grid gap-1.5">
                <Row label="Coins" value={de(calculatePrestigeStartingCoins(after, GAME_CONFIG.STARTING_COINS))} />
                <Row label="Personal" value="0" />
                <Row label="Ausbau" value="0" />
                <Row label="Automaten" value="Classic" />
              </dl>
            </section>
          </div>
        </>
      ) : (
        <section className="panel p-4">
          <p className="font-display text-5xl leading-none font-bold text-primary">{de(Math.max(requirement - earnings, 0))}</p>
          <p className="mt-1.5">Einnahmen fehlen noch bis zum Prestige</p>
          <Progress value={Math.min((earnings / requirement) * 100, 100)} aria-label="Einnahmen bis zum Prestige" className="mt-4 h-3" />
          <p className="mt-2 text-right text-sm text-muted-foreground">
            {de(Math.floor(earnings))} / {de(requirement)}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Dafür gibt es mindestens{' '}
            <strong className="text-foreground">+{calculatePrestigeReward(requirement)} Prestigepunkt</strong>
            {points > 0 && (
              <>
                . Jetzt verdient dein Personal <strong className="text-foreground">{multiplierText(multiplierNow)}</strong>
              </>
            )}
            .
          </p>
        </section>
      )}

      <section className="panel p-4">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 className="text-2xl leading-none">Dein Rang</h2>
          <p className="text-sm text-muted-foreground">
            {canPrestige ? 'nach Prestige ' : ''}
            {after} {nextRankThreshold === undefined ? 'Punkte' : `von ${nextRankThreshold} Punkten bis ${getPrestigeRank(nextRankThreshold).label}`}
          </p>
        </div>
        <ul className="ranks">
          {RANK_ROW.map((threshold) => {
            const entry = getPrestigeRank(threshold)
            const key = entry.name.toLowerCase() as keyof typeof PRESTIGE_RANK_ASSETS
            const active = entry.name === rank.name
            return (
              <li key={threshold} className={cn('rank', active && 'rank-now')}>
                <AssetImage src={PRESTIGE_RANK_ASSETS[key]} alt="" loading="lazy" />
                <span>
                  {entry.label}
                  {threshold > 0 && ` ${threshold}`}
                  {active && <span className="sr-only"> (erreicht)</span>}
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="lounge-confirm sticky bottom-0 z-10 -mx-4 mt-auto bg-gradient-to-t from-background from-70% to-transparent px-4 pb-3 pt-6">
        <HoldToConfirm
          disabled={!canPrestige}
          label="Gedrückt halten: Prestige"
          disabledLabel="Prestige noch gesperrt"
          onConfirm={confirm}
          onAssistiveActivate={() => setConfirmOpen(true)}
          footnote={
            canPrestige
              ? newlyUnlocked.length > 0
                ? `Neu dabei: ${newlyUnlocked.map((milestone) => milestone.bonus).join('; ')}`
                : nextMilestone
                  ? `Nächster Meilenstein bei ${nextMilestone.points} Punkten: ${nextMilestone.bonus}`
                  : undefined
              : 'Prestige zählt die Einnahmen dieses Laufs.'
          }
        />
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Prestige bestätigen?"
        description={`Coins, Personal, Ausbau und Automaten werden zurückgesetzt.\nDiamanten, Level und Erfolge bleiben.\nDu bekommst +${reward} Prestigepunkte.`}
        confirmLabel="Zurücksetzen bestätigen"
        tone="danger"
        onConfirm={confirm}
      />

      <GameDialog
        open={helpOpen}
        onOpenChange={setHelpOpen}
        title="So funktioniert Prestige"
        icon={<Warning size={22} weight="fill" />}
        description={`Ab ${de(requirement)} Einnahmen in einem Lauf kannst du neu starten. Dafür gibt es Prestigepunkte, und jeder Punkt erhöht dauerhaft das Personal-Einkommen. Meilensteine schalten Automaten frei.\nBestätigt wird durch Gedrückthalten, damit ein Fehltipp nichts zurücksetzt.`}
        actions={<GameButton onClick={() => setHelpOpen(false)}>Verstanden</GameButton>}
      />
    </ScenePage>
  )
}

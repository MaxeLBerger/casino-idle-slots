import { useState } from 'react'
import { Question, Warning } from '@phosphor-icons/react'

import { ConfirmDialog, GameDialog } from '@/components/game/GameDialog'
import { GameButton } from '@/components/game/GameButton'
import { GameCard } from '@/components/game/GameCard'
import { ScreenHeader, ScreenShell } from '@/components/game/ScreenShell'
import { AssetImage } from '@/components/ui/asset-image'
import { Progress } from '@/components/ui/progress'
import { GAME_CONFIG, PRESTIGE_RANK_ASSETS } from '@/constants/game.constants'
import { MAP_BUILDING_ASSETS } from '@/constants/map.constants'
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
    <div className="flex items-center justify-between gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-bold tabular-nums text-foreground">{value}</span>
    </div>
  )
}

function StateChip({ ready, children }: { ready: boolean; children: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold',
        ready
          ? 'border-success-500/60 bg-success-500/15 text-success-400'
          : 'border-gold-500/50 bg-gold-500/10 text-gold-300',
      )}
    >
      {children}
    </span>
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

  const rankRow = (
    <GameCard className="bg-card/70">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-bold text-foreground">Rang</h2>
        <p className="text-right text-xs text-muted-foreground">
          {canPrestige ? 'nach Prestige ' : 'jetzt '}
          {after} {nextRankThreshold === undefined ? `Punkte, Rang ${rank.label}` : `von ${nextRankThreshold} bis ${getPrestigeRank(nextRankThreshold).label}`}
        </p>
      </div>
      <ul className="grid grid-cols-4 gap-1">
        {RANK_ROW.map((threshold) => {
          const entry = getPrestigeRank(threshold)
          const key = entry.name.toLowerCase() as keyof typeof PRESTIGE_RANK_ASSETS
          const active = entry.name === rank.name
          return (
            <li key={threshold} className="flex flex-col items-center gap-1 text-center">
              <AssetImage
                src={PRESTIGE_RANK_ASSETS[key]}
                alt=""
                loading="lazy"
                className={cn('size-11 object-contain', active ? 'drop-shadow-glow-gold-md' : 'opacity-50 grayscale')}
              />
              <span className={cn('text-xs font-bold', active ? 'text-gold-300' : 'text-muted-foreground')}>
                {entry.label}
                {threshold > 0 && ` ${threshold}`}
                {active && <span className="sr-only"> (erreicht)</span>}
              </span>
            </li>
          )
        })}
      </ul>
    </GameCard>
  )

  return (
    <ScreenShell bare className="p-4 pb-0" innerClassName="flex min-h-full flex-col">
      <ScreenHeader
        title="VIP Lounge"
        compactBack
        align="center"
        className="mb-2"
        action={
          <GameButton variant="ghost" size="icon" aria-label="Hilfe zum Prestige" className="bg-snow/5 text-snow" onClick={() => setHelpOpen(true)}>
            <Question size={20} aria-hidden="true" />
          </GameButton>
        }
      />

      <div className="flex flex-1 flex-col gap-3">
        <div className="flex flex-col items-center gap-2">
          <AssetImage
            src={MAP_BUILDING_ASSETS.facility_vip}
            alt=""
            className="h-24 w-auto object-contain min-[390px]:h-28 drop-shadow-glow-gold-title"
          />
          <StateChip ready={canPrestige}>{canPrestige ? 'Bereit für Prestige' : 'Noch gesperrt'}</StateChip>
        </div>

        {canPrestige ? (
          <>
            <div className="text-center">
              <p className="font-orbitron text-5xl font-black leading-none text-primary">+{reward}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Prestigepunkte{points > 0 ? ` · danach ${points + reward} statt ${points}` : ''}
              </p>
            </div>

            <GameCard className="bg-card/70 text-center">
              <p className="flex items-center justify-center gap-3 font-orbitron font-bold">
                <span className="text-xl text-muted-foreground">{multiplierText(multiplierNow)}</span>
                <span aria-hidden="true" className="text-lg text-muted-foreground">→</span>
                <span className="sr-only">auf</span>
                <span className="text-3xl text-accent">{multiplierText(multiplierAfter)}</span>
              </p>
              <p className="mt-1 text-xs font-semibold text-muted-foreground">Personal-Einkommen</p>
            </GameCard>

            <div className="grid grid-cols-2 gap-3">
              <GameCard className="space-y-1.5 bg-card/70 p-3">
                <h2 className="text-sm font-bold text-success-400">Bleibt</h2>
                <Row label="Diamanten" value={de(gameState.diamonds ?? 0)} />
                <Row label="Level" value={String(gameState.level ?? 1)} />
                <Row label="Erfolge" value={achievementsKept} />
              </GameCard>
              <GameCard className="space-y-1.5 bg-card/70 p-3">
                <h2 className="text-sm font-bold text-crimson-500">Startet neu</h2>
                <Row label="Coins" value={de(calculatePrestigeStartingCoins(after, GAME_CONFIG.STARTING_COINS))} />
                <Row label="Personal" value="0" />
                <Row label="Upgrades" value="0" />
                <Row label="Automaten" value="Classic" />
              </GameCard>
            </div>

            {rankRow}
          </>
        ) : (
          <>
            <div className="text-center">
              <p className="font-orbitron text-4xl font-black leading-none text-primary">{de(Math.max(requirement - earnings, 0))}</p>
              <p className="mt-1 text-sm text-muted-foreground">Einnahmen bis zum Prestige</p>
            </div>

            <GameCard className="bg-card/70">
              <Progress value={Math.min((earnings / requirement) * 100, 100)} aria-label="Einnahmen bis zum Prestige" className="h-2" />
              <p className="mt-2 text-right text-xs tabular-nums text-muted-foreground">
                {de(Math.floor(earnings))} / {de(requirement)}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Ab {de(requirement)} Einnahmen: mindestens{' '}
                <strong className="text-foreground">+{calculatePrestigeReward(requirement)} Prestigepunkt</strong>
                {points > 0 && (
                  <>
                    {' '}
                    (jetzt <strong className="text-foreground">{multiplierText(multiplierNow)}</strong> Personal-Einkommen)
                  </>
                )}
              </p>
            </GameCard>

            {rankRow}
          </>
        )}
      </div>

      <div className="sticky bottom-0 -mx-4 mt-3 bg-gradient-to-t from-ink-950 via-ink-950/95 to-transparent px-4 pb-3 pt-2">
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
        description={`Coins, Personal, Upgrades und Automaten werden zurückgesetzt.\nDiamanten, Level und Erfolge bleiben.\nDu bekommst +${reward} Prestigepunkte.`}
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
    </ScreenShell>
  )
}

import { useState } from 'react'
import { m, AnimatePresence } from 'framer-motion'
import { Trophy, Sparkle, ArrowRight, Warning, Crown, Lightning, Coins } from '@phosphor-icons/react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import { AssetImage } from '@/components/ui/asset-image'
import { PRESTIGE_RANK_ASSETS, GAME_CONFIG } from '@/constants/game.constants'
import { formatNumber, formatDecimal } from '@/lib/utils'
import {
  calculatePrestigeReward,
  calculatePrestigeMultiplier,
  calculatePrestigeStartingCoins,
  getNextMilestone,
  getUnlockedMilestones,
  formatPrestigeBonus,
  getPrestigeRank,
} from '@/lib/prestige'

interface PrestigeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentPrestigePoints: number
  totalEarnings: number
  currentCoins: number
  level: number
  /** Ob die Mindest-Einnahmen dieses Laufs erreicht sind. */
  canPrestige: boolean
  onConfirm: () => void
}

export function PrestigeDialog({
  open,
  onOpenChange,
  currentPrestigePoints,
  totalEarnings,
  currentCoins,
  level,
  canPrestige,
  onConfirm,
}: PrestigeDialogProps) {
  const [confirming, setConfirming] = useState(false)

  const prestigeReward = canPrestige ? calculatePrestigeReward(totalEarnings) : 0
  const earningsRequirement = GAME_CONFIG.PRESTIGE_EARNINGS_REQUIREMENT
  const requirementProgress = Math.min((totalEarnings / earningsRequirement) * 100, 100)
  const newPrestigeTotal = currentPrestigePoints + prestigeReward
  const currentMultiplier = calculatePrestigeMultiplier(currentPrestigePoints)
  const newMultiplier = calculatePrestigeMultiplier(newPrestigeTotal)
  const newStartingCoins = calculatePrestigeStartingCoins(newPrestigeTotal, GAME_CONFIG.STARTING_COINS)
  
  const nextMilestone = getNextMilestone(newPrestigeTotal)
  const unlockedMilestones = getUnlockedMilestones(newPrestigeTotal)
  const newlyUnlockedMilestones = unlockedMilestones.filter(
    m => m.points > currentPrestigePoints && m.points <= newPrestigeTotal
  )
  
  const currentRank = getPrestigeRank(currentPrestigePoints)
  const newRank = getPrestigeRank(newPrestigeTotal)
  const currentRankKey = currentRank.name.toLowerCase() as keyof typeof PRESTIGE_RANK_ASSETS
  const newRankKey = newRank.name.toLowerCase() as keyof typeof PRESTIGE_RANK_ASSETS
  const currentRankBadge = PRESTIGE_RANK_ASSETS[currentRankKey]
  const newRankBadge = PRESTIGE_RANK_ASSETS[newRankKey]

  const handleConfirm = () => {
    if (!confirming) {
      setConfirming(true)
      return
    }
    // Das Schließen übernimmt onConfirm (goBack nur bei Erfolg). Ein zusätzliches
    // onOpenChange(false) würde ein zweites Mal zurücknavigieren.
    onConfirm()
    setConfirming(false)
  }

  const handleCancel = () => {
    setConfirming(false)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-xl lg:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-2xl">
            <Trophy size={28} weight="fill" className="text-primary" />
            Prestige bestätigen
          </DialogTitle>
          <DialogDescription>
            Prüf vor dem Prestige, was du gewinnst und was du verlierst
          </DialogDescription>
        </DialogHeader>

        {/* min-w-0: sonst drückt der breiteste Inhalt die Grid-Spalte über den Dialog hinaus */}
        <div className="min-w-0 space-y-4 py-4">
          {/* Voraussetzung — vorher konnte man ohne jede Bedingung prestigen,
              was pro Klick Startguthaben und Prestigepunkte geschenkt hat. */}
          {!canPrestige && (
            <Card className="p-4 bg-amber-500/10 border-amber-500/40">
              <div className="flex items-center gap-2 mb-2">
                <Warning size={18} weight="fill" className="text-amber-400" />
                <span className="text-sm font-bold text-amber-300">Noch nicht bereit</span>
              </div>
              <p className="text-sm text-muted-foreground mb-3">
                Du brauchst {formatNumber(earningsRequirement)} Einnahmen in diesem Lauf, um zu prestigen.
              </p>
              <Progress value={requirementProgress} aria-label="Einnahmen bis zum Prestige" className="h-2" />
              <p className="text-xs text-muted-foreground mt-2 text-right">
                {formatNumber(totalEarnings)} / {formatNumber(earningsRequirement)}
              </p>
            </Card>
          )}

          {/* Prestige Reward */}
          <Card className="p-6 bg-gradient-to-br from-primary/20 to-accent/10 border-primary/50 relative overflow-hidden">
            {newRankBadge && (
              <div className="absolute -right-2 -top-4 opacity-40">
                <AssetImage
                  src={newRankBadge}
                  alt={newRank.label}
                  className="w-16 h-16 object-contain drop-shadow-[0_0_16px_rgba(251,191,36,0.9)] icon-blend"
                  loading="lazy"
                />
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <Sparkle size={20} weight="fill" className="text-primary" />
                  Prestige-Belohnung
                </h3>
                <p className="text-sm text-muted-foreground">Richtet sich nach deinen Einnahmen</p>
              </div>
              <m.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="ml-auto text-right"
              >
                <div className="text-4xl font-bold text-primary">+{prestigeReward}</div>
                <div className="text-sm text-muted-foreground">Prestigepunkte</div>
              </m.div>
            </div>
            <div className="flex items-center gap-3 text-sm mt-2">
              {currentRankBadge && (
                <AssetImage
                  src={currentRankBadge}
                  alt={currentRank.label}
                  className="w-8 h-8 object-contain drop-shadow-[0_0_10px_rgba(148,163,184,0.8)] icon-blend"
                  loading="lazy"
                />
              )}
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
                <span className="text-muted-foreground">Prestigepunkte gesamt:</span>
                <span className={`font-bold ${currentRank.color}`}>{currentPrestigePoints}</span>
                <ArrowRight size={16} weight="bold" />
                <span className={`font-bold ${newRank.color}`}>{newPrestigeTotal}</span>
              </div>
            </div>
            {newRank.name !== currentRank.name && (
              <div className="mt-3 p-2 bg-background/50 rounded flex items-center justify-center gap-2">
                {newRankBadge && (
                  <AssetImage
                    src={newRankBadge}
                    alt={newRank.label}
                    className="w-7 h-7 object-contain drop-shadow-[0_0_12px_rgba(251,191,36,0.9)] icon-blend"
                    loading="lazy"
                  />
                )}
                <Crown size={16} weight="fill" className={newRank.color} />
                <span className="text-sm font-bold">Rangaufstieg: <span className={newRank.color}>{newRank.label}</span></span>
              </div>
            )}
          </Card>

          {/* Multiplier Boost & Starting Bonus */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="p-4 bg-card/50 border-border">
              <h3 className="text-base font-bold flex items-center gap-2 mb-2">
                <Lightning size={18} weight="fill" className="text-accent" />
                Multiplikator-Schub
              </h3>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Aktuell:</span>
                  <span className="font-bold">{formatDecimal(currentMultiplier, 2)}x</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Neu:</span>
                  <span className="font-bold text-accent">{formatDecimal(newMultiplier, 2)}x</span>
                </div>
                <Separator className="my-2" />
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Bonus:</span>
                  <span className="font-bold text-green-500">
                    +{formatDecimal((newMultiplier - currentMultiplier) * 100, 1)}%
                  </span>
                </div>
              </div>
            </Card>

            <Card className="p-4 bg-card/50 border-border">
              <h3 className="text-base font-bold flex items-center gap-2 mb-2">
                <Coins size={18} weight="fill" className="text-primary" />
                Neustart
              </h3>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Coins:</span>
                  <span className="font-bold text-primary">{newStartingCoins.toLocaleString('de-DE')}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Multiplikator:</span>
                  <span className="font-bold text-accent">{formatPrestigeBonus(newPrestigeTotal)}</span>
                </div>
              </div>
            </Card>
          </div>

          {/* New Milestones */}
          {newlyUnlockedMilestones.length > 0 && (
            <Card className="p-6 bg-gradient-to-br from-accent/20 to-primary/10 border-accent/50">
              <h3 className="text-lg font-bold flex items-center gap-2 mb-3">
                <Crown size={20} weight="fill" className="text-accent" />
                Neue Meilensteine freigeschaltet!
              </h3>
              <div className="space-y-2">
                {newlyUnlockedMilestones.map((milestone) => (
                  <m.div
                    key={milestone.points}
                    initial={{ x: -20, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    className="flex items-center gap-3 p-3 rounded-lg bg-background/50"
                  >
                    <Badge className="bg-accent text-white">{milestone.points} PP</Badge>
                    <div className="flex-1">
                      <div className="font-semibold">{milestone.bonus}</div>
                      <div className="text-xs text-muted-foreground">
                        +{(milestone.multiplier * 100).toFixed(0)}% dauerhafter Bonus
                      </div>
                    </div>
                  </m.div>
                ))}
              </div>
            </Card>
          )}

          {/* Next Milestone Progress */}
          {nextMilestone && (
            <Card className="p-4 bg-card/50 border-border">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold">Nächster Meilenstein</span>
                <span className="text-sm text-muted-foreground">
                  {newPrestigeTotal}/{nextMilestone.points} PP
                </span>
              </div>
              <Progress 
                value={(newPrestigeTotal / nextMilestone.points) * 100}
                aria-label="Fortschritt zum nächsten Meilenstein"
                className="h-2"
              />
              <p className="text-xs text-muted-foreground mt-2">{nextMilestone.bonus}</p>
            </Card>
          )}

          {/* What You'll Lose */}
          <Card className="p-6 bg-destructive/10 border-destructive/50">
            <h3 className="text-lg font-bold flex items-center gap-2 mb-3 text-destructive">
              <Warning size={20} weight="fill" />
              Das wird zurückgesetzt
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Coins:</span>
                <span className="font-mono">{currentCoins.toLocaleString('de-DE')}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Alle Upgrades:</span>
                <span>Zurück auf 0</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Automaten:</span>
                <span>Zurück zur Classic Lounge</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Personal:</span>
                <span>Alle entlassen</span>
              </div>
              <Separator />
              <div className="flex items-center justify-between text-green-500">
                <span>Level & XP:</span>
                <span className="font-bold">✓ Bleibt (Level {level})</span>
              </div>
              <div className="flex items-center justify-between text-green-500">
                <span>Erfolge:</span>
                <span className="font-bold">✓ Bleiben</span>
              </div>
            </div>
          </Card>

          {/* Confirmation Buttons */}
          <div className="flex flex-col gap-3 pt-4 sm:flex-row">
            <Button
              variant="outline"
              className="h-11 sm:h-9 sm:flex-1"
              onClick={handleCancel}
            >
              Abbrechen
            </Button>
            <AnimatePresence mode="wait">
              {!confirming ? (
                <m.div
                  key="first-click"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="sm:flex-1"
                >
                  <Button
                    className="h-11 sm:h-9 w-full bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90"
                    onClick={handleConfirm}
                    disabled={!canPrestige}
                  >
                    <Trophy size={20} weight="fill" className="mr-2" />
                    {canPrestige ? 'Jetzt Prestige machen' : 'Voraussetzung offen'}
                  </Button>
                </m.div>
              ) : (
                <m.div
                  key="confirm-click"
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                  className="sm:flex-1"
                >
                  <Button
                    variant="destructive"
                    className="h-11 sm:h-9 w-full"
                    onClick={handleConfirm}
                  >
                    <Warning size={20} weight="fill" className="mr-2" />
                    Zurücksetzen bestätigen
                  </Button>
                </m.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

import { motion } from 'framer-motion'
import { Calendar, Trophy, Check, Clock } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { AssetImage } from '@/components/ui/asset-image'
import { DailyChallenge } from '@/lib/achievements'
import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants'
import { CHALLENGE_ICON_ASSETS } from '@/constants/ui.constants'

// Helper function to map challenge titles to icon assets
function getChallengeIcon(title: string): string {
  const titleToKey: Record<string, keyof typeof CHALLENGE_ICON_ASSETS> = {
    'Dreh-Rausch': 'spinFrenzy',
    'Gewinnserie': 'winStreak',
    'Coin-Sammler': 'coinCollector',
    'Großgewinn-Jagd': 'bigWin',
    'Spin-Meister': 'spinMaster',
    'Glückstag': 'luckyDay',
    'Glücksritter': 'fortuneSeeker',
  }
  const key = titleToKey[title]
  return key ? CHALLENGE_ICON_ASSETS[key] : CHALLENGE_ICON_ASSETS.spinFrenzy
}

interface DailyChallengesProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  dailyChallenge: DailyChallenge | null
  challengeProgress: number
  challengeCompleted: boolean
  onClaim: () => void
  timeUntilReset: string
}

export function DailyChallenges({
  open,
  onOpenChange,
  dailyChallenge,
  challengeProgress,
  challengeCompleted,
  onClaim,
  timeUntilReset
}: DailyChallengesProps) {
  if (!dailyChallenge) return null

  const progressPercent = Math.min((challengeProgress / dailyChallenge.target) * 100, 100)
  const canClaim = challengeProgress >= dailyChallenge.target && !challengeCompleted

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-2xl flex items-center gap-2">
            <Calendar size={28} weight="fill" className="text-accent" />
            Tagesaufgabe
          </DialogTitle>
          <DialogDescription className="flex items-center gap-2">
            <Clock size={16} />
            Neu in {timeUntilReset}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <Card className={`p-6 relative overflow-hidden ${challengeCompleted ? 'border-primary' : canClaim ? 'border-accent' : 'border-border'}`}>
            {challengeCompleted && (
              <div className="absolute top-3 right-3">
                <Badge className="bg-primary text-primary-foreground">
                  <Check size={14} weight="bold" className="mr-1" />
                  Geschafft
                </Badge>
              </div>
            )}

            <div className="flex items-start gap-4 mb-4">
              <AssetImage 
                src={getChallengeIcon(dailyChallenge.title)} 
                alt={dailyChallenge.title}
                className="w-12 h-12 object-contain flex-shrink-0"
              />
              <div className="flex-1">
                <h3 className="text-2xl font-bold font-display mb-1">{dailyChallenge.title}</h3>
                <p className="text-muted-foreground">{dailyChallenge.description}</p>
              </div>
            </div>

            {!challengeCompleted && (
              <div className="space-y-2 mb-4">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">Fortschritt</span>
                  <span className="text-muted-foreground tabular-nums">
                    {challengeProgress} / {dailyChallenge.target}
                  </span>
                </div>
                <Progress value={progressPercent} className="h-3" />
              </div>
            )}

            <div className="flex items-center gap-2 mb-4">
              <Badge className="bg-primary/15 text-primary flex items-center gap-1">
                {CURRENCY_ICON_ASSETS.coins && (
                  <AssetImage
                    src={CURRENCY_ICON_ASSETS.coins}
                    alt="Coins"
                    className="w-3.5 h-3.5 object-contain"
                    loading="lazy"
                  />
                )}
                <span>+{dailyChallenge.reward.toLocaleString('de-DE')} Coins</span>
              </Badge>
              {dailyChallenge.rewardPrestige && (
                <Badge className="bg-accent/15 text-accent flex items-center gap-1">
                  <Trophy size={16} weight="fill" className="mr-1" />
                  <span>+{dailyChallenge.rewardPrestige} Prestige</span>
                </Badge>
              )}
            </div>

            {canClaim && (
              <Button
                onClick={onClaim}
                size="lg"
                className="w-full bg-accent hover:bg-accent/90 text-accent-foreground"
              >
                <Trophy size={20} weight="fill" className="mr-2" />
                Belohnung abholen
              </Button>
            )}

            {challengeCompleted && (
              <div className="text-center py-2">
                <p className="text-sm text-muted-foreground">
                  Komm morgen für eine neue Aufgabe wieder!
                </p>
              </div>
            )}
          </Card>

          <Card className="p-4 bg-muted/50">
            <h4 className="font-semibold mb-2 flex items-center gap-2">
              <Calendar size={18} weight="fill" />
              Über Tagesaufgaben
            </h4>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>• Schließe Aufgaben ab und hol dir Bonusbelohnungen</li>
              <li>• Alle 24 Stunden gibt es eine neue Aufgabe</li>
              <li>• Aufgaben wechseln um Mitternacht (UTC)</li>
              <li>• Dein Fortschritt wird automatisch gezählt</li>
            </ul>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  )
}

interface DailyChallengeCardProps {
  dailyChallenge: DailyChallenge | null
  challengeProgress: number
  challengeCompleted: boolean
  onClick: () => void
}

export function DailyChallengeCard({
  dailyChallenge,
  challengeProgress,
  challengeCompleted,
  onClick
}: DailyChallengeCardProps) {
  if (!dailyChallenge) return null

  const progressPercent = Math.min((challengeProgress / dailyChallenge.target) * 100, 100)
  const canClaim = challengeProgress >= dailyChallenge.target && !challengeCompleted

  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
    >
      <Card 
        className={`p-4 cursor-pointer transition-colors hover:bg-accent/10 ${challengeCompleted ? 'border-primary' : canClaim ? 'border-accent' : ''}`}
        onClick={onClick}
      >
        <div className="flex items-center gap-3 mb-3">
          <AssetImage 
            src={getChallengeIcon(dailyChallenge.title)} 
            alt={dailyChallenge.title}
            className="w-8 h-8 object-contain flex-shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-bold text-sm truncate">{dailyChallenge.title}</h3>
              {challengeCompleted && (
                <Badge variant="default" className="text-xs">
                  <Check size={12} weight="bold" />
                </Badge>
              )}
              {canClaim && (
                <Badge className="bg-accent text-accent-foreground text-xs">
                  Abholen!
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground truncate">
              {dailyChallenge.description}
            </p>
          </div>
        </div>

        {!challengeCompleted && (
          <>
            <Progress value={progressPercent} className="h-2 mb-2" />
            <div className="flex justify-between items-center text-xs">
              <span className="text-muted-foreground tabular-nums">
                {challengeProgress} / {dailyChallenge.target}
              </span>
              <Badge variant="secondary" className="text-xs flex items-center gap-1">
                +{dailyChallenge.reward}
                <AssetImage src={CURRENCY_ICON_ASSETS.coins} alt="Coins" className="w-3.5 h-3.5 object-contain" />
              </Badge>
            </div>
          </>
        )}

        {challengeCompleted && (
          <div className="text-center py-1">
            <Badge className="bg-primary text-primary-foreground flex items-center gap-1">
              <Check size={14} weight="bold" />
              Geschafft!
            </Badge>
          </div>
        )}
      </Card>
    </motion.div>
  )
}

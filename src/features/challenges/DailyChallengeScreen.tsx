import React from 'react';
import { motion } from 'framer-motion';
import { CalendarCheck, Fire, Trophy } from '@phosphor-icons/react';

import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { getDailyChallenge } from '@/lib/progression';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { BackButton } from '@/components/ui/BackButton';
import { AssetImage } from '@/components/ui/asset-image';
import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants';
import { formatNumber } from '@/lib/utils';

export const DailyChallengeScreen: React.FC = () => {
  const { gameState, claimDailyReward } = useGame();
  const { navigateTo } = useNavigation();

  const challenge = getDailyChallenge(gameState);
  const progress = gameState.dailyChallengeProgress ?? 0;
  const completed = gameState.dailyChallengeCompleted ?? false;
  const claimed = gameState.dailyChallengeClaimed ?? false;
  const percent = Math.min((progress / challenge.target) * 100, 100);

  return (
    <div className="h-full overflow-y-auto overscroll-contain p-4 pb-24">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <BackButton />
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <CalendarCheck size={26} weight="fill" className="text-primary" />
              Event Plaza
            </h1>
            <p className="text-sm text-muted-foreground">Deine Tagesaufgabe</p>
          </div>
        </div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="p-6 bg-gradient-to-br from-primary/15 to-accent/5 border-primary/30">
            <div className="flex items-start gap-4 mb-4">
              {challenge.icon && (
                <AssetImage
                  src={challenge.icon}
                  alt={challenge.title}
                  className="w-14 h-14 object-contain icon-blend shrink-0"
                  loading="lazy"
                />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl font-bold text-foreground">{challenge.title}</h2>
                  {completed && (
                    <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
                      Geschafft
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">{challenge.description}</p>
              </div>
            </div>

            <div className="mb-4">
              <div className="flex items-center justify-between text-sm mb-1">
                <span className="text-muted-foreground">Fortschritt</span>
                <span className="font-semibold text-foreground">
                  {formatNumber(Math.min(progress, challenge.target))} / {formatNumber(challenge.target)}
                </span>
              </div>
              <Progress value={percent} className="h-2.5" />
            </div>

            <div className="flex items-center gap-4 text-sm mb-5">
              <span className="flex items-center gap-1.5">
                <AssetImage src={CURRENCY_ICON_ASSETS.coins} alt="" className="w-5 h-5 icon-blend" loading="lazy" />
                <span className="font-semibold text-primary">+{formatNumber(challenge.reward)}</span>
              </span>
              {challenge.rewardPrestige ? (
                <span className="flex items-center gap-1.5">
                  <AssetImage
                    src={CURRENCY_ICON_ASSETS.prestigePoints}
                    alt=""
                    className="w-5 h-5 icon-blend"
                    loading="lazy"
                  />
                  <span className="font-semibold text-purple-300">+{challenge.rewardPrestige}</span>
                </span>
              ) : null}
              <span className="flex items-center gap-1.5">
                <AssetImage src={CURRENCY_ICON_ASSETS.diamonds} alt="" className="w-5 h-5 icon-blend" loading="lazy" />
                <span className="font-semibold text-cyan-300">+10</span>
              </span>
            </div>

            <Button
              onClick={claimDailyReward}
              disabled={!completed || claimed}
              className="w-full h-11 bg-gradient-to-r from-amber-400 to-orange-500 text-[#050317] font-semibold disabled:opacity-50"
            >
              {claimed ? 'Bereits eingelöst' : completed ? 'Belohnung abholen' : 'Noch nicht abgeschlossen'}
            </Button>
          </Card>
        </motion.div>

        <Card className="p-4 mt-4 bg-card/70 border-border/50 flex items-center gap-3">
          <Fire size={24} weight="fill" className="text-orange-400 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-foreground">
              Login-Serie: {gameState.loginStreak ?? 0} {gameState.loginStreak === 1 ? 'Tag' : 'Tage'}
            </p>
            <p className="text-xs text-muted-foreground">
              Komm täglich zurück — nach 7 Tagen in Folge gibt es ein Achievement.
            </p>
          </div>
        </Card>

        <Button
          variant="outline"
          onClick={() => navigateTo('SOCIAL_HUB')}
          className="w-full mt-3 h-11 gap-2"
        >
          <Trophy size={18} weight="fill" />
          Bestenliste ansehen
        </Button>
      </div>
    </div>
  );
};

export default DailyChallengeScreen;

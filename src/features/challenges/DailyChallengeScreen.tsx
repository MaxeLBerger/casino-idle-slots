import React from 'react';
import { m } from 'framer-motion';
import { CalendarCheck, Fire, Trophy } from '@phosphor-icons/react';

import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { getDailyChallenge } from '@/lib/progression';
import { GameCard } from '@/components/game/GameCard';
import { GameButton } from '@/components/game/GameButton';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScreenHeader, ScreenShell } from '@/components/game/ScreenShell';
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
    <ScreenShell>
      <ScreenHeader
        title="Event Plaza"
        icon={<CalendarCheck size={26} weight="fill" />}
        subtitle="Deine Tagesaufgabe"
      />

        <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <GameCard className="p-6 bg-gradient-to-br from-primary/15 to-accent/5 border-primary/30">
            <div className="flex items-start gap-4 mb-4">
              {challenge.icon && (
                <AssetImage
                  src={challenge.icon}
                  alt=""
                  className="w-14 h-14 object-contain shrink-0"
                  loading="lazy"
                />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl font-bold text-foreground">{challenge.title}</h2>
                  {completed && (
                    <Badge className="bg-win-500/20 text-win-300 border-win-500/40">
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
              <Progress value={percent} aria-label="Fortschritt der Tagesaufgabe" className="h-2.5" />
            </div>

            <div className="flex items-center gap-4 text-sm mb-5">
              <span className="flex items-center gap-1.5">
                <AssetImage src={CURRENCY_ICON_ASSETS.coins} alt="" className="w-5 h-5" loading="lazy" />
                <span className="font-semibold text-primary">+{formatNumber(challenge.reward)}</span>
              </span>
              {challenge.rewardPrestige ? (
                <span className="flex items-center gap-1.5">
                  <AssetImage
                    src={CURRENCY_ICON_ASSETS.prestigePoints}
                    alt=""
                    className="w-5 h-5"
                    loading="lazy"
                  />
                  <span className="font-semibold text-prestige-300">+{challenge.rewardPrestige}</span>
                </span>
              ) : null}
              <span className="flex items-center gap-1.5">
                <AssetImage src={CURRENCY_ICON_ASSETS.diamonds} alt="" className="w-5 h-5" loading="lazy" />
                <span className="font-semibold text-diamond-300">+10</span>
              </span>
            </div>

            <GameButton
              onClick={claimDailyReward}
              disabled={!completed || claimed}
              variant={!completed || claimed ? 'outline' : 'gold'}
              className="w-full font-semibold disabled:opacity-100 disabled:text-muted-foreground"
            >
              {claimed ? 'Bereits eingelöst' : completed ? 'Belohnung abholen' : 'Noch nicht abgeschlossen'}
            </GameButton>
          </GameCard>
        </m.div>

        <GameCard className="mt-4 bg-card/70 flex items-center gap-3">
          <Fire size={24} weight="fill" className="text-ember-400 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-foreground">
              Login-Serie: {gameState.loginStreak ?? 0} {gameState.loginStreak === 1 ? 'Tag' : 'Tage'}
            </p>
            <p className="text-xs text-muted-foreground">
              Komm täglich zurück: nach 7 Tagen in Folge gibt es einen Erfolg.
            </p>
          </div>
        </GameCard>

        <GameButton
          variant="outline"
          onClick={() => navigateTo('SOCIAL_HUB')}
          className="w-full mt-3 gap-2"
        >
          <Trophy size={18} weight="fill" aria-hidden="true" />
          Bestenliste ansehen
        </GameButton>
    </ScreenShell>
  );
};


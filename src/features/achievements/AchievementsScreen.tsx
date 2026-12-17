import React, { useMemo } from 'react';
import { m } from 'framer-motion';
import { Trophy, Check, Lock } from '@phosphor-icons/react';

import { useGame } from '@/contexts/GameContext';
import { ACHIEVEMENTS, type Achievement } from '@/lib/achievements';
import { getAchievementProgress } from '@/lib/progression';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { BackButton } from '@/components/ui/BackButton';
import { AssetImage } from '@/components/ui/asset-image';
import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants';
import { formatNumber } from '@/lib/utils';

const CATEGORY_LABELS: Record<Achievement['category'], string> = {
  spins: 'Spins',
  wins: 'Gewinne',
  earnings: 'Einnahmen',
  upgrades: 'Upgrades',
  prestige: 'Prestige',
  special: 'Spezial',
};

const CATEGORY_ORDER: Achievement['category'][] = ['spins', 'wins', 'earnings', 'upgrades', 'prestige', 'special'];

export const AchievementsScreen: React.FC = () => {
  const { gameState } = useGame();
  const unlocked = useMemo(() => new Set(gameState.unlockedAchievements ?? []), [gameState.unlockedAchievements]);

  const grouped = useMemo(
    () =>
      CATEGORY_ORDER.map((category) => ({
        category,
        items: ACHIEVEMENTS.filter((a) => a.category === category),
      })).filter((group) => group.items.length > 0),
    [],
  );

  return (
    <div className="h-full overflow-y-auto overscroll-contain p-4 pb-24">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <BackButton />
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Trophy size={26} weight="fill" className="text-primary" />
              Erfolge
            </h1>
            <p className="text-sm text-muted-foreground">
              {unlocked.size} von {ACHIEVEMENTS.length} freigeschaltet
            </p>
          </div>
        </div>

        <Progress value={(unlocked.size / ACHIEVEMENTS.length) * 100} aria-label="Freigeschaltete Erfolge" className="h-2 mb-6" />

        <div className="space-y-6">
          {grouped.map(({ category, items }) => (
            <section key={category}>
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-300 mb-2">
                {CATEGORY_LABELS[category]}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {items.map((achievement) => {
                  const isUnlocked = unlocked.has(achievement.id);
                  const progress = getAchievementProgress(gameState, achievement);
                  const percent = Math.min((progress / achievement.requirement) * 100, 100);

                  return (
                    <m.div
                      key={achievement.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25 }}
                    >
                      <Card
                        className={`p-3 h-full flex flex-col gap-2 ${
                          isUnlocked ? 'border-primary/60 bg-primary/5' : 'bg-card/70'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`w-10 h-10 shrink-0 rounded-xl bg-[#0b0418] flex items-center justify-center overflow-hidden ${
                              isUnlocked ? '' : 'grayscale opacity-60'
                            }`}
                          >
                            {achievement.icon ? (
                              <AssetImage
                                src={achievement.icon}
                                alt={achievement.title}
                                className="w-7 h-7 object-contain icon-blend"
                                loading="lazy"
                              />
                            ) : (
                              <Lock size={18} className="text-slate-500" />
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-foreground truncate">
                                {achievement.title}
                              </span>
                              {isUnlocked && (
                                <Badge className="bg-primary text-primary-foreground text-[10px] shrink-0">
                                  <Check size={10} weight="bold" className="mr-0.5" />
                                  OK
                                </Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground line-clamp-2">
                              {achievement.description}
                            </p>
                          </div>
                        </div>

                        {!isUnlocked && (
                          <div>
                            <Progress value={percent} aria-label={`Fortschritt: ${achievement.title}`} className="h-1.5" />
                            <p className="text-[10px] text-muted-foreground mt-1 text-right">
                              {formatNumber(Math.min(progress, achievement.requirement))} /{' '}
                              {formatNumber(achievement.requirement)}
                            </p>
                          </div>
                        )}

                        <div className="flex items-center gap-3 text-[11px] text-muted-foreground mt-auto">
                          <span className="flex items-center gap-1">
                            <AssetImage
                              src={CURRENCY_ICON_ASSETS.coins}
                              alt=""
                              className="w-3.5 h-3.5 icon-blend"
                              loading="lazy"
                            />
                            {formatNumber(achievement.rewardCoins)}
                          </span>
                          {achievement.rewardPrestige ? (
                            <span className="flex items-center gap-1">
                              <AssetImage
                                src={CURRENCY_ICON_ASSETS.prestigePoints}
                                alt=""
                                className="w-3.5 h-3.5 icon-blend"
                                loading="lazy"
                              />
                              {achievement.rewardPrestige}
                            </span>
                          ) : null}
                          <span className="flex items-center gap-1">
                            <AssetImage
                              src={CURRENCY_ICON_ASSETS.diamonds}
                              alt=""
                              className="w-3.5 h-3.5 icon-blend"
                              loading="lazy"
                            />
                            5
                          </span>
                        </div>
                      </Card>
                    </m.div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};


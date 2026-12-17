import React, { useMemo } from 'react';
import { m } from 'framer-motion';
import { Trophy, Check, Lock } from '@phosphor-icons/react';

import { useGame } from '@/contexts/GameContext';
import { ACHIEVEMENTS, type Achievement } from '@/lib/achievements';
import { getAchievementProgress } from '@/lib/progression';
import { GameCard } from '@/components/game/GameCard';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScreenHeader, ScreenShell } from '@/components/game/ScreenShell';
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
    <ScreenShell>
      <ScreenHeader
        title="Erfolge"
        icon={<Trophy size={26} weight="fill" />}
        subtitle={<>{unlocked.size} von {ACHIEVEMENTS.length} freigeschaltet</>}
      />

        <Progress value={(unlocked.size / ACHIEVEMENTS.length) * 100} aria-label="Freigeschaltete Erfolge" className="h-2 mb-6" />

        <div className="space-y-6">
          {grouped.map(({ category, items }) => (
            <section key={category}>
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-2">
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
                      <GameCard
                        className={`p-3 h-full flex flex-col gap-2 ${
                          isUnlocked ? 'border-primary/60 bg-primary/5' : 'bg-card/70'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`w-10 h-10 shrink-0 rounded-xl bg-surface-raised flex items-center justify-center overflow-hidden ${
                              isUnlocked ? '' : 'grayscale opacity-60'
                            }`}
                          >
                            {achievement.icon ? (
                              <AssetImage
                                src={achievement.icon}
                                alt=""
                                className="w-7 h-7 object-contain"
                                loading="lazy"
                              />
                            ) : (
                              <Lock size={18} className="text-muted-foreground" aria-hidden="true" />
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-sm font-semibold text-foreground truncate">
                                {achievement.title}
                              </h3>
                              {isUnlocked && (
                                <Badge className="bg-primary text-primary-foreground text-xs shrink-0">
                                  <Check size={10} weight="bold" className="mr-0.5" aria-hidden="true" />
                                  OK
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {achievement.description}
                            </p>
                          </div>
                        </div>

                        {!isUnlocked && (
                          <div>
                            <Progress value={percent} aria-label={`Fortschritt: ${achievement.title}`} className="h-1.5" />
                            <p className="text-xs text-muted-foreground mt-1 text-right">
                              {formatNumber(Math.min(progress, achievement.requirement))} /{' '}
                              {formatNumber(achievement.requirement)}
                            </p>
                          </div>
                        )}

                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-auto">
                          <span className="flex items-center gap-1">
                            <AssetImage
                              src={CURRENCY_ICON_ASSETS.coins}
                              alt=""
                              className="w-3.5 h-3.5"
                              loading="lazy"
                            />
                            {formatNumber(achievement.rewardCoins)}
                          </span>
                          {achievement.rewardPrestige ? (
                            <span className="flex items-center gap-1">
                              <AssetImage
                                src={CURRENCY_ICON_ASSETS.prestigePoints}
                                alt=""
                                className="w-3.5 h-3.5"
                                loading="lazy"
                              />
                              {achievement.rewardPrestige}
                            </span>
                          ) : null}
                          <span className="flex items-center gap-1">
                            <AssetImage
                              src={CURRENCY_ICON_ASSETS.diamonds}
                              alt=""
                              className="w-3.5 h-3.5"
                              loading="lazy"
                            />
                            5
                          </span>
                        </div>
                      </GameCard>
                    </m.div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
    </ScreenShell>
  );
};


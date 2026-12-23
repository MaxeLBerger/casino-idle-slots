import { useMemo, useState } from 'react';

import { GameButton } from '@/components/game/GameButton';
import { GameDialog } from '@/components/game/GameDialog';
import { Reward } from '@/components/game/Reward';
import { ScenePage } from '@/components/game/ScenePage';
import { AssetImage } from '@/components/ui/asset-image';
import { Progress } from '@/components/ui/progress';
import { useGame } from '@/contexts/GameContext';
import { ACHIEVEMENTS, type Achievement } from '@/lib/achievements';
import { ACHIEVEMENT_DIAMONDS, getAchievementProgress } from '@/lib/progression';
import { cn, formatAmount } from '@/lib/utils';
import type { GameState } from '@/types/game.types';

const CATEGORIES: readonly { label: string; of: readonly Achievement['category'][] }[] = [
  { label: 'Spins', of: ['spins'] },
  { label: 'Gewinne und Einnahmen', of: ['wins', 'earnings'] },
  { label: 'Prestige', of: ['prestige'] },
  { label: 'Ausbau und Treue', of: ['upgrades', 'special'] },
];

const GROUPS = CATEGORIES.map(({ label, of }) => ({
  label,
  items: ACHIEVEMENTS.filter((achievement) => of.includes(achievement.category)),
}));

function progressOf(state: GameState, achievement: Achievement) {
  const value = Math.min(getAchievementProgress(state, achievement), achievement.requirement);
  return { value, percent: (value / achievement.requirement) * 100 };
}

/** Kurzform der Schwelle für das Schildchen an der Medaille: "500", "25K", "1 Mio.". */
const shortGoal = (value: number) =>
  value >= 1_000_000 ? `${value / 1_000_000} Mio.` : value >= 1000 ? `${value / 1000}K` : String(value);

function Rewards({ achievement }: { achievement: Achievement }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1">
      <Reward currency="coins" amount={achievement.rewardCoins} />
      <Reward currency="diamonds" amount={ACHIEVEMENT_DIAMONDS} />
      {achievement.rewardPrestige ? <Reward currency="prestigePoints" amount={achievement.rewardPrestige} /> : null}
    </div>
  );
}

/** Die Trophäenhalle: oben die drei nächsten Ziele, darunter alle Medaillen nach Bereich. */
export function AchievementsScreen() {
  const { gameState } = useGame();
  const [selected, setSelected] = useState<Achievement | null>(null);
  const unlocked = useMemo(() => new Set(gameState.unlockedAchievements ?? []), [gameState.unlockedAchievements]);

  const next = ACHIEVEMENTS.filter((achievement) => !unlocked.has(achievement.id))
    .map((achievement) => ({ achievement, ...progressOf(gameState, achievement) }))
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 3);

  const shown = selected && { ...progressOf(gameState, selected), won: unlocked.has(selected.id) };

  return (
    <ScenePage scene="achievements" title="Erfolge" note={`${unlocked.size} von ${ACHIEVEMENTS.length} Medaillen`}>
      {next.length > 0 && (
        <section aria-labelledby="next-goals">
          <h2 id="next-goals" className="section-title">
            Als Nächstes
          </h2>
          <ul className="panel divide-y divide-border px-4">
            {next.map(({ achievement, value, percent }) => (
              <li key={achievement.id} className="flex items-center gap-3 py-3">
                <AssetImage src={achievement.icon} alt="" className="size-12 shrink-0 object-contain" />
                <div className="min-w-0 flex-1">
                  <h3 className="text-xl leading-tight">{achievement.title}</h3>
                  <p className="text-sm text-muted-foreground">{achievement.description}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <Progress value={percent} aria-label={`Fortschritt: ${achievement.title}`} className="flex-1" />
                    <span className="text-sm font-semibold">
                      {formatAmount(value)} / {formatAmount(achievement.requirement)}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {GROUPS.map(({ label, items }) => (
        <section key={label}>
          <h2 className="section-title">
            {label}
            <span>
              {items.filter((item) => unlocked.has(item.id)).length} von {items.length}
            </span>
          </h2>
          <ul className="panel medal-wall">
            {items.map((achievement) => {
              const won = unlocked.has(achievement.id);
              return (
                <li key={achievement.id} className="grid">
                  <button
                    type="button"
                    onClick={() => setSelected(achievement)}
                    className={cn('medal', won && 'medal-won')}
                    style={{ '--done': progressOf(gameState, achievement).percent } as React.CSSProperties}
                  >
                    <span className="medal-disc">
                      <AssetImage src={achievement.icon} alt="" loading="lazy" />
                      {achievement.requirement > 1 && (
                        <span aria-hidden="true" className="medal-mark">
                          {shortGoal(achievement.requirement)}
                        </span>
                      )}
                    </span>
                    <span className="medal-name">{achievement.title}</span>
                    <span className="sr-only">{won ? '(erreicht)' : '(offen)'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <GameDialog
        centered
        open={selected !== null}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected?.title}
        description={selected?.description}
        actions={<GameButton onClick={() => setSelected(null)}>Alles klar</GameButton>}
      >
        {selected && shown && (
          <div className="grid gap-4">
            <div
              className={cn('medal justify-self-center', shown.won && 'medal-won')}
              style={{ '--done': shown.percent } as React.CSSProperties}
            >
              <span className="medal-disc">
                <AssetImage src={selected.icon} alt="" />
              </span>
            </div>
            <p className="text-center font-semibold">
              {shown.won ? 'Erreicht' : `${formatAmount(shown.value)} von ${formatAmount(selected.requirement)}`}
            </p>
            <div className="panel flex flex-wrap items-center justify-between gap-2 bg-background px-4 py-3">
              <span className="text-sm text-muted-foreground">{shown.won ? 'Erhalten' : 'Belohnung'}</span>
              <Rewards achievement={selected} />
            </div>
          </div>
        )}
      </GameDialog>
    </ScenePage>
  );
}

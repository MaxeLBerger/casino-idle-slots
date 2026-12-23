import { Check, Trophy } from '@phosphor-icons/react';

import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { DAILY_CHALLENGE_DIAMONDS, getDailyChallenge } from '@/lib/progression';
import { GameButton } from '@/components/game/GameButton';
import { Reward } from '@/components/game/Reward';
import { ScenePage } from '@/components/game/ScenePage';
import { AssetImage } from '@/components/ui/asset-image';
import { Progress } from '@/components/ui/progress';
import { formatAmount } from '@/lib/utils';

/** So viele Tage in Folge braucht der Erfolg "Treuer Spieler". */
const STREAK_GOAL = 7;

/** Event Plaza: die Tagesaufgabe als Eintrittskarte, darunter die Stempelkarte der Login-Serie. */
export function DailyChallengeScreen() {
  const { gameState, claimDailyReward } = useGame();
  const { navigateTo } = useNavigation();

  const challenge = getDailyChallenge(gameState);
  const progress = Math.min(gameState.dailyChallengeProgress ?? 0, challenge.target);
  const completed = gameState.dailyChallengeCompleted ?? false;
  const claimed = gameState.dailyChallengeClaimed ?? false;
  const streak = gameState.loginStreak ?? 0;

  return (
    <ScenePage
      scene="event"
      title="Event Plaza"
      note={claimed ? 'Morgen gibt es eine neue Aufgabe' : completed ? 'Deine Belohnung liegt bereit' : 'Deine Aufgabe für heute'}
    >
      <article className="ticket">
        <div className="ticket-top">
          <div className="flex items-center gap-4">
            <AssetImage src={challenge.icon} alt="" className="size-[72px] shrink-0 object-contain" />
            <div className="min-w-0">
              <h2 className="text-3xl leading-none">{challenge.title}</h2>
              <p className="mt-1.5 text-base">{challenge.description}</p>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Progress value={(progress / challenge.target) * 100} aria-label="Fortschritt der Tagesaufgabe" className="h-3 flex-1" />
            <span className="font-display text-xl leading-none font-bold">
              {formatAmount(progress)} / {formatAmount(challenge.target)}
            </span>
          </div>
        </div>
        <div className="ticket-stub">
          <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="text-sm">{claimed ? 'Erhalten' : 'Belohnung'}</span>
            <Reward currency="coins" amount={challenge.reward} />
            <Reward currency="diamonds" amount={DAILY_CHALLENGE_DIAMONDS} />
            {challenge.rewardPrestige ? <Reward currency="prestigePoints" amount={challenge.rewardPrestige} /> : null}
          </div>
          {claimed ? (
            <p className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-void/30 font-semibold">
              <Check size={20} weight="bold" className="text-accent" aria-hidden="true" />
              Belohnung abgeholt
            </p>
          ) : completed ? (
            <GameButton size="lg" className="w-full text-xl" onClick={claimDailyReward}>
              Belohnung abholen
            </GameButton>
          ) : (
            <GameButton size="lg" className="w-full text-xl" onClick={() => navigateTo('SLOT_MACHINE')}>
              Zum Automaten
            </GameButton>
          )}
        </div>
      </article>

      <section aria-labelledby="streak">
        <h2 id="streak" className="section-title">
          Login-Serie
          <span>
            {streak} {streak === 1 ? 'Tag' : 'Tage'}
          </span>
        </h2>
        <div className="panel p-4">
          <div className="stamps" aria-hidden="true">
            {Array.from({ length: STREAK_GOAL }, (_, index) => (
              <span key={index} className={index < streak ? 'stamp stamp-done' : 'stamp'}>
                {index < streak ? <Check size={20} weight="bold" /> : index + 1}
              </span>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {streak >= STREAK_GOAL
              ? 'Stempelkarte voll. Den Erfolg „Treuer Spieler“ hast du damit geschafft.'
              : 'Komm jeden Tag vorbei: Nach 7 Tagen in Folge gibt es einen Erfolg.'}
          </p>
        </div>
      </section>

      <GameButton variant="violet" size="lg" onClick={() => navigateTo('SOCIAL_HUB')} className="mt-5 w-full">
        <Trophy size={20} weight="fill" aria-hidden="true" />
        Bestenliste ansehen
      </GameButton>
    </ScenePage>
  );
}

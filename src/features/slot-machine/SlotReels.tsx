import type { SlotReelView, SlotTierId } from '@/types';
import { cn } from '@/lib/utils';
import { ReelStrip } from './ReelStrip';

interface SlotReelsProps {
  tier: SlotTierId;
  pool: string[];
  reels: SlotReelView[];
  /** Die Gewinnlinie leuchtet, solange ein Gewinn angezeigt wird. */
  hit?: boolean;
}

/** Walzenfenster: je Walze drei Felder, die Gewinnlinie als Band über der mittleren Reihe. */
export function SlotReels({ tier, pool, reels, hit = false }: SlotReelsProps) {
  return (
    <div className="reel-window">
      {reels.map((reel, index) => (
        <ReelStrip
          key={reel.id ?? `${index}`}
          tier={tier}
          pool={pool}
          symbol={reel.symbol}
          phase={reel.phase}
          delayMs={reel.delayMs}
          isWinning={reel.isWinning}
          isTense={reel.isTense}
          index={index}
        />
      ))}
      <div className={cn('payline', hit && 'payline-hit')} aria-hidden />
    </div>
  );
}

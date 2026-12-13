import type { SlotReelView, SlotTierId } from '@/types';
import { ReelStrip } from './ReelStrip';

interface SlotReelsProps {
  tier: SlotTierId;
  pool: string[];
  reels: SlotReelView[];
}

export function SlotReels({ tier, pool, reels }: SlotReelsProps) {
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
      <div className="payline" aria-hidden />
    </div>
  );
}

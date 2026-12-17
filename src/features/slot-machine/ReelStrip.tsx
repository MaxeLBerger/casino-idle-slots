import { useEffect, useState } from 'react';

import { SLOT_SYMBOL_ASSETS, type SlotSymbolId } from '@/constants/asset.constants';
import { AssetImage } from '@/components/ui/asset-image';
import { playReelStopSound } from '@/lib/sounds';
import { cn } from '@/lib/utils';
import { symbolName } from './win-text';
import type { ReelPhase, SlotTierId } from '@/types';

interface ReelStripProps {
  tier: SlotTierId;
  /** Symbole, die auf dieser Maschine vorbeilaufen. */
  pool: string[];
  symbol: string;
  phase: ReelPhase;
  delayMs: number;
  isWinning: boolean;
  isTense?: boolean;
  index: number;
}

/** Eine Walze: drei Felder, oben und unten die Nachbarn, in der Mitte die Gewinnlinie. */
export function ReelStrip({ tier, pool, symbol, phase, delayMs, isWinning, isTense, index }: ReelStripProps) {
  const [landed, setLanded] = useState(true);
  if (phase === 'spin' && landed) setLanded(false);

  useEffect(() => {
    if (phase === 'spin' || landed) return;
    const timer = setTimeout(() => {
      setLanded(true);
      playReelStopSound();
    }, delayMs);
    return () => clearTimeout(timer);
  }, [phase, delayMs, landed]);

  const assets = SLOT_SYMBOL_ASSETS[tier];
  const position = Math.max(0, pool.indexOf(symbol));
  const neighbour = (offset: number) => pool[(position + offset + index + pool.length * 2) % pool.length] ?? symbol;
  const strip = [...pool, ...pool.slice().reverse()];

  // Nur das Feld auf der Gewinnlinie hat einen Bildtext; Nachbarn und Lauf sind Dekor.
  const cell = (name: string, key: string, highlight = false) => {
    const src = assets[name as SlotSymbolId];
    return (
      <div key={key} className="reel-cell">
        {src ? (
          <AssetImage src={src} alt={key === 'center' ? symbolName(name) : ''} className={cn('reel-symbol', highlight && 'reel-symbol-win')} />
        ) : (
          <span className="text-xs text-snow/60">{name}</span>
        )}
      </div>
    );
  };

  return (
    <div
      className={cn('reel', isWinning && landed && 'reel-win', isTense && !landed && 'reel-tense')}
    >
      {landed ? (
        <div key="still" className="reel-column reel-land">
          {cell(neighbour(1), 'above')}
          {cell(symbol, 'center', isWinning)}
          {cell(neighbour(2), 'below')}
        </div>
      ) : (
        <div key="rolling" className="reel-roll" style={{ animationDuration: `${strip.length * 55}ms` }}>
          {[...strip, ...strip].map((name, i) => cell(name, `roll-${i}`))}
        </div>
      )}
    </div>
  );
}

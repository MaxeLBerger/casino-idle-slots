import { SLOT_SYMBOL_ASSETS, type SlotSymbolId } from '@/constants/asset.constants';
import { AssetImage } from '@/components/ui/asset-image';
import { cn } from '@/lib/utils';
import type { SlotMachineConfig } from '@/types';
import { formatFactor, formatMultiplier, lineMultiplier, symbolName } from './win-text';

const VOLATILITY = { low: 'niedrig', medium: 'mittel', high: 'hoch', extreme: 'extrem' } as const;

interface PaytableProps {
  machine: SlotMachineConfig;
  /** Symbol der zuletzt getroffenen vollen Linie; sein Feld leuchtet. */
  highlight?: string | null;
}

/** Gewinnplan als immer sichtbare Symbolleiste, direkt aus der Maschinenkonfiguration. */
export function Paytable({ machine, highlight = null }: PaytableProps) {
  const profile = machine.payoutProfile;
  const assets = SLOT_SYMBOL_ASSETS[machine.tier];
  const rows = machine.symbols
    .map(symbol => ({ symbol, multiplier: lineMultiplier(machine, symbol) }))
    .sort((a, b) => a.multiplier - b.multiplier);
  const rtp = (profile.verifiedRtp * 100).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  return (
    <section aria-labelledby="paytable-title" className="flex flex-col gap-2">
      <h2 id="paytable-title" className="sr-only">Gewinnplan</h2>
      <ul className="grid grid-cols-4 gap-2 lg:grid-cols-2">
        {rows.map(row => (
          <li key={row.symbol} className={cn('paytable-chip', highlight === row.symbol && 'paytable-chip-hit')}>
            <AssetImage
              src={assets[row.symbol as SlotSymbolId]}
              alt=""
              className="size-6 shrink-0 object-contain min-[390px]:size-7 lg:size-10"
            />
            <span className="sr-only">{`${machine.reels} ${symbolName(row.symbol, machine.reels)}: `}</span>
            <span>{formatFactor(row.multiplier)}</span>
          </li>
        ))}
      </ul>
      <div className="flex justify-between gap-3 text-xs text-snow/70">
        <p>{machine.reels} gleiche auf der Linie gewinnen</p>
        <p className="shrink-0">Quote {rtp} %</p>
      </div>
      <p className="text-xs text-snow/60">
        Paar {formatMultiplier(profile.consolationMultiplier)} · Jackpot {formatMultiplier(profile.jackpotMultiplier)} ·
        Ultra-Jackpot {formatMultiplier(profile.ultraJackpotMultiplier)} · Volatilität {VOLATILITY[profile.volatility]}
      </p>
    </section>
  );
}

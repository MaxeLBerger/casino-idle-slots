import { SLOT_SYMBOL_ASSETS, type SlotSymbolId } from '@/constants/asset.constants';
import { AssetImage } from '@/components/ui/asset-image';
import { GameButton } from '@/components/game/GameButton';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { formatAmount } from '@/lib/utils';
import type { SlotMachineConfig } from '@/types';
import { formatMultiplier, lineMultiplier, symbolName } from './win-text';

const VOLATILITY = {
  low: 'niedrig, oft kleine Gewinne',
  medium: 'mittel',
  high: 'hoch, selten große Gewinne',
  extreme: 'extrem, sehr selten sehr große Gewinne',
} as const;

interface PaytableProps {
  machine: SlotMachineConfig;
  name: string;
  bet: number;
}

/** Knopf "Gewinnplan" mit Dialog, direkt aus der Maschinenkonfiguration und für den aktuellen Einsatz. */
export function Paytable({ machine, name, bet }: PaytableProps) {
  const profile = machine.payoutProfile;
  const assets = SLOT_SYMBOL_ASSETS[machine.tier];
  const lines = machine.symbols
    .map((symbol) => ({ symbol, count: machine.reels, multiplier: lineMultiplier(machine, symbol) }))
    .sort((a, b) => b.multiplier - a.multiplier);
  const rows = [
    { symbol: 'ultra', title: 'Ultra-Jackpot', multiplier: profile.ultraJackpotMultiplier },
    { symbol: 'wild', title: 'Jackpot', multiplier: profile.jackpotMultiplier },
    ...lines.map((line) => ({ ...line, title: `${machine.reels} ${symbolName(line.symbol, machine.reels)}` })),
  ];
  const rtp = (profile.verifiedRtp * 100).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  return (
    <Dialog>
      <DialogTrigger asChild>
        <GameButton variant="ghost" className="slot-plan-button">
          Gewinnplan
        </GameButton>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-popover p-5 sm:max-w-md">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="text-3xl">Gewinnplan</DialogTitle>
          <DialogDescription>
            {name}, Einsatz {formatAmount(bet)}. Nur die mittlere Reihe zählt.
          </DialogDescription>
        </DialogHeader>
        <ul className="grid gap-1.5">
          {rows.map((row) => (
            <li key={row.symbol} className="flex items-center gap-3 rounded-xl bg-muted/50 py-1 pr-4 pl-1">
              <span className="plan-symbol">
                <AssetImage src={assets[row.symbol as SlotSymbolId]} alt="" />
              </span>
              <span className="flex-1 font-semibold">{row.title}</span>
              <span className="text-sm text-muted-foreground">{formatMultiplier(row.multiplier)}</span>
              <span className="min-w-16 text-right font-display text-xl font-bold text-gold-400">
                {formatAmount(Math.floor(bet * row.multiplier))}
              </span>
            </li>
          ))}
        </ul>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Trostpreis</dt>
          <dd>Ein Paar bringt {formatMultiplier(profile.consolationMultiplier)} Einsatz</dd>
          <dt className="text-muted-foreground">Quote</dt>
          <dd>{rtp} % fließen im Schnitt zurück</dd>
          <dt className="text-muted-foreground">Schwankung</dt>
          <dd>{VOLATILITY[profile.volatility]}</dd>
        </dl>
      </DialogContent>
    </Dialog>
  );
}

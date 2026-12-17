import { SLOT_SYMBOL_ASSETS, type SlotSymbolId } from '@/constants/asset.constants';
import { AssetImage } from '@/components/ui/asset-image';
import { formatNumber } from '@/lib/utils';
import type { SlotMachineConfig } from '@/types';

/** Gewinnplan für den aktuellen Einsatz, direkt aus der Maschinenkonfiguration. */
export function Paytable({ machine, bet }: { machine: SlotMachineConfig; bet: number }) {
  const profile = machine.payoutProfile;
  const assets = SLOT_SYMBOL_ASSETS[machine.tier];
  const rows = [
    { key: 'ultra', symbol: 'ultra', label: 'Ultra-Jackpot', multiplier: profile.ultraJackpotMultiplier },
    { key: 'jackpot', symbol: 'wild', label: 'Jackpot', multiplier: profile.jackpotMultiplier },
    ...machine.symbols
      .map(symbol => ({
        key: symbol,
        symbol,
        label: `${machine.reels} gleiche`,
        multiplier: profile.paytable[symbol]?.[machine.reels] ?? 0,
      }))
      .sort((a, b) => b.multiplier - a.multiplier),
  ];

  return (
    <details className="group rounded-2xl border border-snow/10 bg-void/40 px-4">
      {/* Der Innenabstand liegt auf der Zeile selbst: so ist sie 44 px hoch antippbar. */}
      <summary className="cursor-pointer py-3 text-sm font-semibold text-snow/80">
        Gewinnplan
        <span className="ml-2 text-xs font-normal text-snow/50">
          Quote {(profile.verifiedRtp * 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %
        </span>
      </summary>
      <ul className="mb-3 space-y-1.5">
        {rows.map(row => (
          <li key={row.key} className="flex items-center gap-3 text-sm">
            <AssetImage src={assets[row.symbol as SlotSymbolId]} alt="" className="h-8 w-8 object-contain" />
            <span className="flex-1 text-snow/70">{row.label}</span>
            <span className="text-snow/50">{row.multiplier}×</span>
            <span className="w-24 text-right font-semibold text-gold-300">
              {formatNumber(Math.round(bet * row.multiplier))}
            </span>
          </li>
        ))}
        <li className="pt-1 text-xs text-snow/50">
          Ein Paar gibt {profile.consolationMultiplier}× den Einsatz zurück. Jackpots können bei jedem Spin fallen.
        </li>
      </ul>
    </details>
  );
}

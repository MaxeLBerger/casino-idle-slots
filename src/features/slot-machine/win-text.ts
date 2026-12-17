import type { SlotSymbolId } from '@/constants/asset.constants';
import type { SlotMachineConfig } from '@/types';

/** Deutsche Namen der Walzensymbole: Einzahl für Bildtexte, Mehrzahl für die Gewinnzeile. */
const SYMBOL_NAMES: Record<SlotSymbolId, readonly [one: string, many: string]> = {
  cherry: ['Kirsche', 'Kirschen'],
  bell: ['Glocke', 'Glocken'],
  seven: ['Sieben', 'Siebenen'],
  bar: ['BAR', 'BAR'],
  gem: ['Edelstein', 'Edelsteine'],
  ice7: ['Eis-Sieben', 'Eis-Siebenen'],
  star: ['Stern', 'Sterne'],
  cocktail: ['Cocktail', 'Cocktails'],
  cash_stack: ['Geldbündel', 'Geldbündel'],
  gold_watch: ['Golduhr', 'Golduhren'],
  yacht: ['Jacht', 'Jachten'],
  emerald_ring: ['Smaragdring', 'Smaragdringe'],
  crown: ['Krone', 'Kronen'],
  scepter: ['Zepter', 'Zepter'],
  throne: ['Thron', 'Throne'],
  faberge_egg: ['Fabergé-Ei', 'Fabergé-Eier'],
  planet: ['Planet', 'Planeten'],
  atom: ['Atom', 'Atome'],
  robot: ['Roboter', 'Roboter'],
  infinity: ['Unendlich-Zeichen', 'Unendlich-Zeichen'],
  dragon: ['Drache', 'Drachen'],
  coin: ['Münze', 'Münzen'],
  lantern: ['Laterne', 'Laternen'],
  firecracker: ['Böller', 'Böller'],
  wild: ['Wild', 'Wilds'],
  multiplier: ['Multiplikator', 'Multiplikatoren'],
  ultra: ['Ultra', 'Ultras'],
};

export const symbolName = (symbol: string, count = 1): string => {
  const names = SYMBOL_NAMES[symbol as SlotSymbolId];
  if (!names) return symbol;
  return count === 1 ? names[0] : names[1];
};

const factor = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 2 });

/** Multiplikator im Satz: "6,5× Einsatz". */
export const formatMultiplier = (value: number): string => `${factor(value)}×`;

/** Multiplikator auf einem Feld des Gewinnplans: "×6,5". */
export const formatFactor = (value: number): string => `×${factor(value)}`;

/** Auszahlungsfaktor einer vollen Linie dieses Symbols (aus der Konfiguration, nur lesen). */
export const lineMultiplier = (machine: SlotMachineConfig, symbol: string): number =>
  machine.payoutProfile.paytable[symbol]?.[machine.reels] ?? 0;

/**
 * Beschreibung eines Gewinns für die Gewinnzeile, z. B. "3 Glocken · 6,5× Einsatz".
 * Jackpots zeigen auf allen Walzen `wild` bzw. `ultra` (siehe slot-engine.ts).
 */
export const describeWin = (
  machine: SlotMachineConfig,
  symbol: string | null,
  matched: number,
  fallbackMultiplier: number,
): string => {
  const profile = machine.payoutProfile;
  if (symbol === 'ultra') return `Ultra-Jackpot · ${formatMultiplier(profile.ultraJackpotMultiplier)} Einsatz`;
  if (symbol === 'wild') return `Jackpot · ${formatMultiplier(profile.jackpotMultiplier)} Einsatz`;
  if (!symbol || matched < 2) return `${formatMultiplier(fallbackMultiplier)} Einsatz`;
  const multiplier = matched >= machine.reels ? lineMultiplier(machine, symbol) : profile.consolationMultiplier;
  return `${matched} ${symbolName(symbol, matched)} · ${formatMultiplier(multiplier || fallbackMultiplier)} Einsatz`;
};

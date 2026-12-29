/**
 * Gewinnauswertung eines Spins. Rein und ohne React, damit die Auszahlungen
 * exakt nachgerechnet werden können (scripts/verify-logic.ts).
 */
import { pickWeightedValue, ratioToTier } from '@/lib/utils';
import type { SlotMachineConfig, WinTier } from '@/types';

export interface SpinOutcome {
  symbols: string[];
  winAmount: number;
  multiplier: number;
  tier: WinTier | null;
  winningIndices: number[];
  isJackpot: boolean;
  isUltraJackpot: boolean;
}

export const evaluateSpin = (
  config: SlotMachineConfig,
  betAmount: number,
  random: () => number = Math.random,
): SpinOutcome => {
  const fallbackSymbol = config.symbols[0] ?? 'seven';
  const availableWeights = config.symbols.reduce<Record<string, number>>((map, symbol) => {
    map[symbol] = config.payoutProfile.symbolWeights[symbol] ?? 1;
    return map;
  }, {});

  const reels = Array.from({ length: config.reels }, () => pickWeightedValue(availableWeights, fallbackSymbol, random));
  const counts = new Map<string, number>();
  reels.forEach(symbol => counts.set(symbol, (counts.get(symbol) ?? 0) + 1));

  let bestSymbol: string | null = null;
  let bestMultiplier = 0;
  let bestMatchCount = 0;

  counts.forEach((count, symbol) => {
    const paytable = config.payoutProfile.paytable[symbol];
    if (!paytable) return;
    const matches = Object.keys(paytable)
      .map(Number)
      .filter(match => count >= match)
      .sort((a, b) => b - a);
    const bestMatch = matches[0];
    if (bestMatch === undefined) return;
    const multiplier = paytable[bestMatch] ?? 0;
    if (multiplier > bestMultiplier) {
      bestMultiplier = multiplier;
      bestSymbol = symbol;
      bestMatchCount = bestMatch;
    }
  });

  let winAmount = 0;
  let tier: WinTier | null = null;
  let winningIndices: number[] = [];
  let isJackpot = false;
  let isUltraJackpot = false;

  const profile = config.payoutProfile;
  const rollUltra = random() < profile.ultraJackpotChance;
  const rollJackpot = random() < profile.jackpotChance;

  if (rollUltra) {
    winAmount = Math.round(betAmount * profile.ultraJackpotMultiplier);
    tier = 'ultra';
    winningIndices = reels.map((_, index) => index);
    isUltraJackpot = true;
  } else if (rollJackpot) {
    winAmount = Math.round(betAmount * profile.jackpotMultiplier);
    tier = 'jackpot';
    winningIndices = reels.map((_, index) => index);
    isJackpot = true;
  } else if (bestSymbol && bestMultiplier > 0) {
    winAmount = Math.round(betAmount * bestMultiplier);
    const indices = reels.reduce<number[]>((acc, symbol, index) => {
      if (symbol === bestSymbol) {
        acc.push(index);
      }
      return acc;
    }, []);
    winningIndices = indices.slice(0, Math.min(bestMatchCount, indices.length));
  } else {
    const hasPair = Array.from(counts.values()).some(count => count === 2);
    if (hasPair && profile.consolationMultiplier > 0) {
      winAmount = Math.round(betAmount * profile.consolationMultiplier);
      const pairSymbol = Array.from(counts.entries()).find(([, count]) => count === 2)?.[0];
      winningIndices = reels.reduce<number[]>((acc, symbol, index) => {
        if (symbol === pairSymbol) {
          acc.push(index);
        }
        return acc;
      }, []).slice(0, 2);
    }
  }

  // Jackpots zahlen unabhängig von den Walzen. Damit man den Treffer auch
  // sieht, zeigen dann alle Walzen das passende Sondersymbol.
  const shown = isUltraJackpot ? reels.map(() => 'ultra') : isJackpot ? reels.map(() => 'wild') : reels;

  const multiplier = betAmount > 0 && winAmount > 0 ? Number((winAmount / betAmount).toFixed(2)) : 0;
  if (!tier) {
    tier = ratioToTier(multiplier);
  }

  return {
    symbols: shown,
    winAmount,
    multiplier,
    tier,
    winningIndices,
    isJackpot,
    isUltraJackpot,
  };
};

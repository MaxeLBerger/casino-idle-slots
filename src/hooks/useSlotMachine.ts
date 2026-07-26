import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';

import { useGame } from '@/contexts/GameContext';
import { SLOT_MACHINE_CONFIGS } from '@/constants/slot.constants';
import { XP_REWARDS } from '@/constants/game.constants';
import {
  playBigWinSound,
  playReelStopSound,
  playSmallWinSound,
  playSpinSound,
  vibrate,
} from '@/lib/sounds';
import { getDiamondChance, getReelSpeedFactor } from '@/lib/upgrades';
import { grantXp, updateDailyChallengeProgress } from '@/lib/progression';
import { pickWeightedValue, ratioToTier } from '@/lib/utils';
import type { GameState, SpinResult } from '@/types/game.types';
import type { SlotMachineConfig, SlotReelView, WinTier } from '@/types';

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Pause zwischen zwei Spins eines Auto-Spin-Durchlaufs. */
const AUTO_SPIN_GAP_MS = 250;

const buildReels = (config: SlotMachineConfig, previous?: SlotReelView[]): SlotReelView[] => {
  return Array.from({ length: config.reels }, (_, index) => {
    // Im Ruhezustand pro Walze ein anderes Symbol. Vorher startete jede Walze
    // auf symbols[0], was wie ein Volltreffer aussah, bevor überhaupt gespielt
    // wurde.
    const placeholder = config.symbols[index % config.symbols.length] ?? 'seven';
    const prevSymbol = previous?.[index]?.symbol ?? placeholder;
    return {
      id: `reel-${index}`,
      symbol: prevSymbol,
      isWinning: false,
      phase: 'idle',
      delayMs: index * config.animationProfile.reelLagMs,
    };
  });
};

interface SpinOutcome {
  symbols: string[];
  winAmount: number;
  multiplier: number;
  tier: WinTier | null;
  winningIndices: number[];
  isJackpot: boolean;
  isUltraJackpot: boolean;
}

const evaluateSpin = (config: SlotMachineConfig, betAmount: number): SpinOutcome => {
  const fallbackSymbol = config.symbols[0] ?? 'seven';
  const availableWeights = config.symbols.reduce<Record<string, number>>((map, symbol) => {
    map[symbol] = config.payoutProfile.symbolWeights[symbol] ?? 1;
    return map;
  }, {});

  const reels = Array.from({ length: config.reels }, () => pickWeightedValue(availableWeights, fallbackSymbol));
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
    if (!matches.length) return;
    const bestMatch = matches[0];
    const multiplier = paytable[bestMatch];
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
  const rollUltra = Math.random() < profile.ultraJackpotChance;
  const rollJackpot = Math.random() < profile.jackpotChance;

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

  const multiplier = betAmount > 0 && winAmount > 0 ? Number((winAmount / betAmount).toFixed(2)) : 0;
  if (!tier) {
    tier = ratioToTier(multiplier);
  }

  return {
    symbols: reels,
    winAmount,
    multiplier,
    tier,
    winningIndices,
    isJackpot,
    isUltraJackpot,
  };
};

const resolveBetFor = (state: GameState, config: SlotMachineConfig, override?: number): number => {
  const options = config.betOptions?.length ? config.betOptions : [10];
  const candidate = override ?? state.currentBet ?? options[0];
  return options.includes(candidate) ? candidate : options[0];
};

export const useSlotMachine = () => {
  const { gameState, setGameState, saveGame } = useGame();
  const [isSpinning, setIsSpinning] = useState(false);
  const [reels, setReels] = useState<SlotReelView[]>(() => buildReels(SLOT_MACHINE_CONFIGS[0]));
  const [lastWinMeta, setLastWinMeta] = useState<{ amount: number; multiplier: number; tier: WinTier | null }>({
    amount: 0,
    multiplier: 0,
    tier: null,
  });

  const machineIndex = gameState?.currentSlotMachine ?? 0;
  const machine = SLOT_MACHINE_CONFIGS[machineIndex] ?? SLOT_MACHINE_CONFIGS[0];
  const betOptions = useMemo(() => machine?.betOptions?.length ? machine.betOptions : [10], [machine]);

  /**
   * Der aktuelle State als Ref. Dadurch bleibt `spin` referenzstabil — vorher
   * hing der Auto-Spin-Effekt an `gameState.coins` und wurde vom Idle-Einkommen
   * jede Sekunde neu aufgesetzt, sodass sein Timer nie ablief.
   */
  const stateRef = useRef(gameState);
  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  const isSpinningRef = useRef(false);

  const currentBet = useMemo(
    () => resolveBetFor(gameState, machine),
    [gameState, machine],
  );

  useEffect(() => {
    // Defer to avoid synchronous state update warning
    const timer = setTimeout(() => {
      setReels(prev => buildReels(machine, prev));
    }, 0);
    return () => clearTimeout(timer);
  }, [machineIndex, machine]);

  const spin = useCallback(async (betOverride?: number) => {
    const state = stateRef.current;
    if (isSpinningRef.current || !state) return;

    const config = SLOT_MACHINE_CONFIGS[state.currentSlotMachine ?? 0] ?? SLOT_MACHINE_CONFIGS[0];
    const betAmount = resolveBetFor(state, config, betOverride);
    if (state.coins < betAmount) return;

    const speed = getReelSpeedFactor(state);
    const animation = {
      spinDurationMs: config.animationProfile.spinDurationMs * speed,
      reelLagMs: config.animationProfile.reelLagMs * speed,
      celebrationDurationMs: config.animationProfile.celebrationDurationMs * speed,
    };

    isSpinningRef.current = true;
    setIsSpinning(true);
    setLastWinMeta({ amount: 0, multiplier: 0, tier: null });
    setReels(prev =>
      prev.map((reel, index) => ({
        ...reel,
        phase: 'spin',
        isWinning: false,
        delayMs: index * animation.reelLagMs,
      }))
    );
    playSpinSound();
    vibrate(10);

    setGameState(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        coins: prev.coins - betAmount,
        totalSpins: (prev.totalSpins ?? 0) + 1,
        currentBet: betAmount,
      };
    });

    await wait(animation.spinDurationMs);

    const outcome = evaluateSpin(config, betAmount);

    setReels(prev =>
      prev.map((reel, index) => ({
        ...reel,
        symbol: outcome.symbols[index] ?? reel.symbol,
        phase: outcome.winningIndices.includes(index) ? 'win' : 'stop',
        isWinning: outcome.winningIndices.includes(index),
        delayMs: index * animation.reelLagMs,
      }))
    );
    playReelStopSound();

    const spinResult: SpinResult = {
      id: uuidv4(),
      timestamp: Date.now(),
      betAmount,
      winAmount: outcome.winAmount,
      isWin: outcome.winAmount > 0,
      symbols: outcome.symbols,
      machineName: config.name,
      multiplier: outcome.multiplier || undefined,
      winTier: outcome.tier ?? undefined,
      winningIndices: outcome.winningIndices,
    };

    setGameState(prev => {
      if (!prev) return prev;

      const isWin = outcome.winAmount > 0;
      const winStreak = isWin ? prev.winStreak + 1 : 0;
      // Lucky Charm: Chance auf einen Diamanten pro Spin — die einzige
      // Diamantenquelle neben Level-Ups und Achievements.
      const foundDiamond = Math.random() < getDiamondChance(prev);

      let next: GameState = {
        ...prev,
        coins: prev.coins + outcome.winAmount,
        diamonds: (prev.diamonds ?? 0) + (foundDiamond ? 1 : 0),
        totalWins: isWin ? (prev.totalWins ?? 0) + 1 : prev.totalWins ?? 0,
        totalEarnings: (prev.totalEarnings ?? 0) + outcome.winAmount,
        lifetimeEarnings: (prev.lifetimeEarnings ?? 0) + outcome.winAmount,
        biggestWin: Math.max(prev.biggestWin ?? 0, outcome.winAmount),
        winStreak,
        maxWinStreak: Math.max(prev.maxWinStreak ?? 0, winStreak),
        spinHistory: [spinResult, ...prev.spinHistory].slice(0, 200),
        lifetimeSpins: (prev.lifetimeSpins ?? 0) + 1,
        lifetimeWins: isWin ? (prev.lifetimeWins ?? 0) + 1 : prev.lifetimeWins ?? 0,
        lifetimeBiggestWin: Math.max(prev.lifetimeBiggestWin ?? 0, outcome.winAmount),
        lastTimestamp: Date.now(),
      };

      if (outcome.isJackpot || outcome.isUltraJackpot) {
        next.achievementProgress = {
          ...next.achievementProgress,
          jackpotsHit: (next.achievementProgress?.jackpotsHit ?? 0) + 1,
        };
      }

      next = grantXp(next, XP_REWARDS.SPIN + (isWin ? XP_REWARDS.WIN : 0)).state;
      next = updateDailyChallengeProgress(next, outcome.winAmount);

      return next;
    });

    if (outcome.winAmount > 0) {
      if (outcome.tier === 'mega' || outcome.tier === 'jackpot' || outcome.tier === 'ultra') {
        playBigWinSound();
        vibrate([30, 40, 60]);
      } else {
        playSmallWinSound();
        vibrate(20);
      }
    }

    setLastWinMeta({
      amount: outcome.winAmount,
      multiplier: outcome.multiplier,
      tier: outcome.tier,
    });

    await wait(animation.celebrationDurationMs);
    setReels(prev => prev.map(reel => ({ ...reel, phase: 'idle', isWinning: false })));
    isSpinningRef.current = false;
    setIsSpinning(false);
    saveGame();
  }, [saveGame, setGameState]);

  // ---------------------------------------------------------------------------
  // Auto-Spin: läuft genau `autoSpinBatchSize` Spins und schaltet sich dann ab.
  // Der Effekt hängt bewusst nur am Toggle, nicht am Guthaben.
  // ---------------------------------------------------------------------------
  const autoSpinEnabled = gameState?.preferences?.autoSpinEnabled ?? false;

  useEffect(() => {
    if (!autoSpinEnabled) return;

    let cancelled = false;
    const batchSize = Math.max(1, stateRef.current?.preferences?.autoSpinBatchSize ?? 10);

    const run = async () => {
      for (let i = 0; i < batchSize && !cancelled; i++) {
        const state = stateRef.current;
        const config = SLOT_MACHINE_CONFIGS[state?.currentSlotMachine ?? 0] ?? SLOT_MACHINE_CONFIGS[0];
        if (!state || state.coins < resolveBetFor(state, config)) break;

        await spin();
        if (cancelled) break;
        await wait(AUTO_SPIN_GAP_MS);
      }

      if (!cancelled) {
        setGameState(prev => {
          if (!prev || !prev.preferences.autoSpinEnabled) return prev;
          return { ...prev, preferences: { ...prev.preferences, autoSpinEnabled: false } };
        });
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [autoSpinEnabled, spin, setGameState]);

  return {
    spin,
    isSpinning,
    reels,
    currentBet,
    betOptions,
    lastWin: lastWinMeta.amount,
    lastWinTier: lastWinMeta.tier,
    lastWinMultiplier: lastWinMeta.multiplier,
  };
};

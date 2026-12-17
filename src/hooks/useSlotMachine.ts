import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { notifyGame } from '@/lib/notify';
import { v4 as uuidv4 } from 'uuid';

import { useGame } from '@/contexts/GameContext';
import { SLOT_MACHINE_CONFIGS } from '@/constants/slot.constants';
import { XP_REWARDS } from '@/constants/game.constants';
import {
  playAchievementSound,
  playBigWinSound,
  playJackpotSound,
  playMegaWinSound,
  playSmallWinSound,
  playSpinSound,
  vibrate,
} from '@/lib/sounds';
import { getDiamondChance, getReelSpeedFactor } from '@/lib/upgrades';
import { grantXp, rolloverDailyChallenge, updateDailyChallengeProgress } from '@/lib/progression';
import { evaluateSpin } from '@/lib/slot-engine';
import { beginPendingAction } from '@/lib/storage/pending-actions';
import type { GameState, SpinResult } from '@/types/game.types';
import type { SlotMachineConfig, SlotReelView, WinTier } from '@/types';

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Pause zwischen zwei Spins eines Auto-Spin-Durchlaufs. */
const AUTO_SPIN_GAP_MS = 250;
/** Dauer der Landebewegung einer Walze (siehe .reel-land in index.css). */
const REEL_LAND_MS = 320;
/** Zusätzliche Drehzeit der letzten Walze, wenn alle anderen gleich sind. */
const TENSION_MS = 900;

const buildReels = (config: SlotMachineConfig, previous?: SlotReelView[]): SlotReelView[] => {
  return Array.from({ length: config.reels }, (_, index) => {
    // Im Ruhezustand pro Walze ein anderes Symbol. Vorher startete jede Walze
    // auf symbols[0], was wie ein Volltreffer aussah, bevor überhaupt gespielt
    // wurde.
    const placeholder = config.symbols[index % config.symbols.length] ?? 'seven';
    // Ein Symbol des vorherigen Automaten hat hier kein Bild.
    const prevSymbol = previous?.[index]?.symbol;
    return {
      id: `reel-${index}`,
      symbol: prevSymbol && config.symbols.includes(prevSymbol) ? prevSymbol : placeholder,
      isWinning: false,
      phase: 'idle',
      delayMs: index * config.animationProfile.reelLagMs,
    };
  });
};

interface LastWinMeta {
  amount: number;
  multiplier: number;
  tier: WinTier | null;
  revealed: boolean;
  /** Symbol der Gewinnlinie (bei Jackpots `wild` bzw. `ultra`), nur zur Anzeige. */
  symbol: string | null;
  /** Anzahl der Walzen, die zum Gewinn gehören (Paar: 2, volle Linie: alle). */
  matched: number;
}

const NO_WIN: LastWinMeta = { revealed: false, amount: 0, multiplier: 0, tier: null, symbol: null, matched: 0 };

const resolveBetFor = (state: GameState, config: SlotMachineConfig, override?: number): number => {
  const options = config.betOptions?.length ? config.betOptions : [10];
  const smallest = options[0] ?? 10;
  const candidate = override ?? state.currentBet ?? smallest;
  return options.includes(candidate) ? candidate : smallest;
};

export const useSlotMachine = () => {
  const { gameState, setGameState, saveGame } = useGame();
  const [isSpinning, setIsSpinning] = useState(false);
  // Bewusst nicht im Spielstand: Auto-Spin startet nur, wenn man ihn gerade einschaltet.
  const [autoSpin, setAutoSpin] = useState(false);
  const [lastWinMeta, setLastWinMeta] = useState<LastWinMeta>(NO_WIN);

  const machineIndex = gameState?.currentSlotMachine ?? 0;
  const machine = SLOT_MACHINE_CONFIGS[machineIndex] ?? SLOT_MACHINE_CONFIGS[0];
  const betOptions = useMemo(() => machine?.betOptions?.length ? machine.betOptions : [10], [machine]);
  const [reels, setReels] = useState<SlotReelView[]>(() => buildReels(machine));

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
    setLastWinMeta(NO_WIN);
    setReels(prev =>
      prev.map((reel, index) => ({
        ...reel,
        phase: 'spin',
        isWinning: false,
        isTense: false,
        delayMs: index * animation.reelLagMs,
      }))
    );
    playSpinSound();
    vibrate(10);

    // Einsatz und Gewinn landen getrennt im Stand. Gibt der Tab das Spiel währenddessen
    // an einen anderen ab, wartet die Übergabe auf die Gutschrift (persistence.ts).
    const endPending = beginPendingAction();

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

    const others = outcome.symbols.slice(0, -1);
    const tension = others.length > 1 && others.every(symbol => symbol === others[0]) ? TENSION_MS * speed : 0;
    const lastIndex = config.reels - 1;
    const delayFor = (index: number) => index * animation.reelLagMs + (index === lastIndex ? tension : 0);

    setReels(prev =>
      prev.map((reel, index) => ({
        ...reel,
        symbol: outcome.symbols[index] ?? reel.symbol,
        phase: outcome.winningIndices.includes(index) ? 'win' : 'stop',
        isWinning: outcome.winningIndices.includes(index),
        isTense: index === lastIndex && tension > 0,
        delayMs: delayFor(index),
      }))
    );

    // Gutschrift und Jubel erst, wenn die letzte Walze steht.
    await wait(delayFor(lastIndex) + REEL_LAND_MS);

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

    // Vor dem Updater gewürfelt, damit die Meldung sicher zum gebuchten Ergebnis passt.
    // Lucky Charm: Chance auf einen Diamanten pro Spin, die einzige
    // Diamantenquelle neben Level-Ups und Achievements.
    const foundDiamond = Math.random() < getDiamondChance(stateRef.current ?? state);
    const landedAt = new Date();

    setGameState(prev => {
      if (!prev) return prev;

      const isWin = outcome.winAmount > 0;
      const winStreak = isWin ? prev.winStreak + 1 : 0;

      // Tageswechsel vor dem Zählen, damit der erste Spin des Tages mitzählt.
      let next: GameState = {
        ...rolloverDailyChallenge(prev, landedAt),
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
      next = updateDailyChallengeProgress(next, outcome.winAmount, landedAt);

      // Im Updater beendet: die Übergabe sichert erst danach, also mit der Gutschrift.
      endPending();
      return next;
    });

    if (outcome.winAmount > 0) {
      if (outcome.tier === 'jackpot' || outcome.tier === 'ultra') {
        playJackpotSound();
        vibrate([30, 40, 60]);
      } else if (outcome.tier === 'mega') {
        playMegaWinSound();
        vibrate([30, 40, 60]);
      } else {
        if (outcome.tier === 'big') playBigWinSound();
        else playSmallWinSound();
        vibrate(20);
      }
    }

    if (foundDiamond) {
      notifyGame({ title: 'Diamant gefunden!', description: '+1 Diamant' });
      playAchievementSound();
    }

    const firstWinning = outcome.winningIndices[0];
    setLastWinMeta({
      revealed: true,
      amount: outcome.winAmount,
      multiplier: outcome.multiplier,
      tier: outcome.tier,
      symbol: outcome.winAmount > 0 && firstWinning !== undefined ? outcome.symbols[firstWinning] ?? null : null,
      matched: outcome.winAmount > 0 ? outcome.winningIndices.length : 0,
    });

    await wait(animation.celebrationDurationMs);
    endPending();
    setReels(prev => prev.map(reel => ({ ...reel, phase: 'idle', isWinning: false, isTense: false })));
    isSpinningRef.current = false;
    setIsSpinning(false);
    void saveGame();
  }, [saveGame, setGameState]);

  // ---------------------------------------------------------------------------
  // Auto-Spin: läuft genau `autoSpinBatchSize` Spins und schaltet sich dann ab.
  // Der Effekt hängt bewusst nur am Toggle, nicht am Guthaben.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!autoSpin) return;

    let cancelled = false;
    const batchSize = Math.max(1, stateRef.current?.preferences?.autoSpinBatchSize ?? 10);

    const run = async () => {
      for (let i = 0; i < batchSize && !cancelled; i++) {
        // Ein laufender Spin (von Hand gestartet) zählt nicht als Runde der Serie.
        while (isSpinningRef.current && !cancelled) await wait(AUTO_SPIN_GAP_MS);
        if (cancelled) break;

        const state = stateRef.current;
        const config = SLOT_MACHINE_CONFIGS[state?.currentSlotMachine ?? 0] ?? SLOT_MACHINE_CONFIGS[0];
        if (!state || state.coins < resolveBetFor(state, config)) break;

        await spin();
        if (cancelled) break;
        await wait(AUTO_SPIN_GAP_MS);
      }

      if (!cancelled) setAutoSpin(false);
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [autoSpin, spin]);

  return {
    spin,
    isSpinning,
    autoSpin,
    setAutoSpin,
    reels,
    currentBet,
    betOptions,
    revealed: lastWinMeta.revealed,
    lastWin: lastWinMeta.amount,
    lastWinTier: lastWinMeta.tier,
    lastWinMultiplier: lastWinMeta.multiplier,
    lastWinSymbol: lastWinMeta.symbol,
    lastWinMatched: lastWinMeta.matched,
  };
};

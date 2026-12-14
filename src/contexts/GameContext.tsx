import React, { createContext, useContext, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { GameState, UpgradeId } from '../types/game.types';
import { useSupabaseGameState } from '../lib/persistence';
import { DEFAULT_GAME_STATE, XP_REWARDS } from '../constants/game.constants';
import { calculatePrestigeReward, applyPrestige, canPrestige as checkCanPrestige } from '../lib/prestige';
import { getWorkerUpgradeCost } from '../constants/workers.constants';
import { purchaseUpgrade } from '../lib/upgrades';
import {
  evaluateAchievements,
  grantXp,
  rolloverDailyChallenge,
  updateLoginStreak,
  claimDailyChallenge,
} from '../lib/progression';
import { playAchievementSound } from '../lib/achievements';
import { playPrestigeSound, playUpgradeSound, setSoundEnabled, setHapticsEnabled } from '../lib/sounds';
import {
  useGameLoop,
  canUnlockWorker,
  calculateOfflineEarnings,
} from '../hooks/game/useGameLoop';

interface GameContextType {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  isLoading: boolean;
  saveGame: () => Promise<boolean>;
  userId: string | null;
  resetGame: () => void;
  // Prestige
  handlePrestige: () => boolean;
  canPrestige: boolean;
  prestigeReward: number;
  // Worker actions
  hireWorker: (workerId: string) => boolean;
  upgradeWorker: (workerId: string) => boolean;
  // Upgrades
  buyUpgrade: (id: UpgradeId) => boolean;
  // CPS values from game loop
  baseCPS: number;
  currentCPS: number;
  prestigeMultiplier: number;
  // Offline earnings (null = nichts zu zeigen)
  offlineEarnings: number | null;
  dismissOfflineEarnings: () => void;
  // Tagesaufgabe
  claimDailyReward: () => boolean;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

const PERSISTENCE_LOAD_TOAST_ID = 'persistence-load-error';
const PERSISTENCE_SAVE_TOAST_ID = 'persistence-save-error';

export const GameProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [gameState, setGameState, , isLoading, userId, saveGameStateImmediately, , lastSeenAt, persistence] =
    useSupabaseGameState<GameState>(DEFAULT_GAME_STATE);

  const [offlineEarnings, setOfflineEarnings] = useState<number | null>(null);

  // -------------------------------------------------------------------------
  // Hinweise zum Spielstand: Laden fehlgeschlagen (dann wird nicht gespeichert)
  // und Speicherfehler (z. B. Browser-Speicher voll)
  // -------------------------------------------------------------------------
  const { loadError, canStartOver, saveError, startOver } = persistence;
  useEffect(() => {
    if (!loadError) return;
    // Der Hinweis bleibt stehen, bis die Lage geklärt ist: nicht wegwischbar, kein
    // Ablauf, und ein Klick auf die Aktion schließt ihn nicht von selbst.
    const sticky = { id: PERSISTENCE_LOAD_TOAST_ID, duration: Infinity, dismissible: false } as const;
    const reloadAction = {
      label: 'Neu laden',
      onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        window.location.reload();
      },
    };
    if (loadError === 'corrupt' && canStartOver) {
      toast.error('Spielstand konnte nicht gelesen werden', {
        ...sticky,
        description: 'Er bleibt unverändert gesichert. Bis du dich entscheidest, wird nichts gespeichert.',
        action: {
          label: 'Neu anfangen',
          onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
            event.preventDefault();
            if (startOver()) {
              toast.dismiss(PERSISTENCE_LOAD_TOAST_ID);
              toast.success('Neuer Spielstand wird ab jetzt gespeichert.');
            } else {
              toast.error('Neu anfangen nicht möglich', {
                ...sticky,
                description:
                  'Der Spielstand wurde inzwischen verändert, vielleicht in einem anderen Tab. Bitte lade die Seite neu. Es wird weiter nichts gespeichert.',
                action: reloadAction,
              });
            }
          },
        },
      });
    } else if (loadError === 'corrupt') {
      toast.error('Spielstand konnte nicht gelesen werden', {
        ...sticky,
        description: 'Er bleibt unverändert erhalten. In dieser Sitzung wird nichts gespeichert.',
        action: reloadAction,
      });
    } else {
      toast.error('Spielstand konnte nicht geladen werden', {
        ...sticky,
        description: 'Dein gespeicherter Stand bleibt unangetastet. In dieser Sitzung wird nichts gespeichert.',
        action: reloadAction,
      });
    }
  }, [loadError, canStartOver, startOver]);

  useEffect(() => {
    if (!saveError) return;
    toast.error('Speichern fehlgeschlagen', {
      id: PERSISTENCE_SAVE_TOAST_ID,
      description: saveError === 'quota'
        ? 'Der Browser-Speicher ist voll. Dein Fortschritt wird gerade nicht gesichert.'
        : 'Dein Fortschritt konnte gerade nicht gesichert werden. Es wird weiter versucht.',
    });
  }, [saveError]);
  const sessionStartedRef = useRef(false);

  // Ensure we always have a valid gameState (never null)
  const safeGameState = gameState ?? DEFAULT_GAME_STATE;

  // Internal addCoins function for the game loop
  const addCoins = useCallback((amount: number) => {
    setGameState(prev => {
      if (!prev) return DEFAULT_GAME_STATE;
      return {
        ...prev,
        coins: prev.coins + amount,
        totalEarnings: prev.totalEarnings + amount,
        lifetimeEarnings: (prev.lifetimeEarnings ?? 0) + amount,
      };
    });
  }, [setGameState]);

  // Game loop for passive income
  const { baseCPS, currentCPS, prestigeMultiplier } = useGameLoop(safeGameState, addCoins, !isLoading);

  // Einstellungen an die Audio-/Haptik-Schicht durchreichen.
  useEffect(() => {
    setSoundEnabled(safeGameState.preferences?.soundEnabled ?? true);
    setHapticsEnabled(safeGameState.preferences?.hapticsEnabled ?? true);
  }, [safeGameState.preferences?.soundEnabled, safeGameState.preferences?.hapticsEnabled]);

  // -------------------------------------------------------------------------
  // Sitzungsstart: Offline-Ertrag, Login-Streak, Tageswechsel
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (isLoading || sessionStartedRef.current) return;
    sessionStartedRef.current = true;

    setGameState(prev => {
      if (!prev) return DEFAULT_GAME_STATE;

      const earned = lastSeenAt > 0 ? calculateOfflineEarnings(prev, lastSeenAt) : 0;
      if (earned > 0) setOfflineEarnings(earned);

      let next: GameState = earned > 0
        ? {
            ...prev,
            coins: prev.coins + earned,
            totalEarnings: prev.totalEarnings + earned,
            lifetimeEarnings: (prev.lifetimeEarnings ?? 0) + earned,
          }
        : prev;

      next = updateLoginStreak(next);
      next = rolloverDailyChallenge(next);
      next = { ...next, lastTimestamp: Date.now() };
      return next;
    });
  }, [isLoading, lastSeenAt, setGameState]);

  // -------------------------------------------------------------------------
  // Achievements zentral auswerten, sobald sich der State ändert
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (isLoading) return;

    const { state: evaluated, unlocked } = evaluateAchievements(safeGameState);
    if (unlocked.length === 0) return;

    setGameState(() => evaluated);
    playAchievementSound();
    for (const achievement of unlocked) {
      toast.success(`Erfolg: ${achievement.title}`, {
        description: `${achievement.description} · +${achievement.rewardCoins.toLocaleString('de-DE')} Coins`,
      });
    }
  }, [safeGameState, isLoading, setGameState]);

  const resetGame = useCallback(() => {
    setGameState({ ...DEFAULT_GAME_STATE, lastTimestamp: Date.now() });
  }, [setGameState]);

  // -------------------------------------------------------------------------
  // Prestige — eine einzige Implementierung, mit Mindestanforderung
  // -------------------------------------------------------------------------
  const canPrestige = checkCanPrestige(safeGameState);
  const prestigeReward = canPrestige ? calculatePrestigeReward(safeGameState.totalEarnings ?? 0) : 0;

  const handlePrestige = useCallback((): boolean => {
    let success = false;

    setGameState(prev => {
      if (!prev) return DEFAULT_GAME_STATE;

      // Reset-Semantik liegt als reine Funktion in lib/prestige und ist dort
      // testbar; unveränderte Referenz = Voraussetzung nicht erfüllt.
      const reset = applyPrestige(prev);
      if (reset === prev) return prev;

      success = true;
      return grantXp(reset, XP_REWARDS.PRESTIGE, false).state;
    });

    if (success) {
      playPrestigeSound();
      toast.success('Prestige!', { description: 'Dein Imperium startet mit dauerhaftem Bonus neu.' });
    }
    return success;
  }, [setGameState]);

  // -------------------------------------------------------------------------
  // Worker
  // -------------------------------------------------------------------------
  const hireWorker = useCallback((workerId: string): boolean => {
    let success = false;
    setGameState(prev => {
      if (!prev) return DEFAULT_GAME_STATE;

      const currentLevel = prev.workers[workerId] || 0;
      if (currentLevel > 0) return prev; // Already hired

      if (!canUnlockWorker(workerId, prev.workers, prev.prestigePoints)) {
        return prev;
      }

      const cost = getWorkerUpgradeCost(workerId, 0);
      if (prev.coins < cost) return prev;

      success = true;
      return {
        ...prev,
        coins: prev.coins - cost,
        workers: {
          ...prev.workers,
          [workerId]: 1,
        },
      };
    });
    if (success) playUpgradeSound();
    return success;
  }, [setGameState]);

  const upgradeWorker = useCallback((workerId: string): boolean => {
    let success = false;
    setGameState(prev => {
      if (!prev) return DEFAULT_GAME_STATE;

      const currentLevel = prev.workers[workerId] || 0;
      if (currentLevel === 0) return prev; // Not hired yet

      const cost = getWorkerUpgradeCost(workerId, currentLevel);
      if (!Number.isFinite(cost)) return prev; // Max level
      if (prev.coins < cost) return prev;

      success = true;
      return {
        ...prev,
        coins: prev.coins - cost,
        workers: {
          ...prev.workers,
          [workerId]: currentLevel + 1,
        },
      };
    });
    if (success) playUpgradeSound();
    return success;
  }, [setGameState]);

  // -------------------------------------------------------------------------
  // Upgrades
  // -------------------------------------------------------------------------
  const buyUpgrade = useCallback((id: UpgradeId): boolean => {
    let success = false;
    setGameState(prev => {
      if (!prev) return DEFAULT_GAME_STATE;

      const purchased = purchaseUpgrade(prev, id);
      if (purchased === prev) return prev; // nicht bezahlbar oder maximal

      success = true;
      return grantXp(purchased, XP_REWARDS.UPGRADE, false).state;
    });
    if (success) playUpgradeSound();
    return success;
  }, [setGameState]);

  // -------------------------------------------------------------------------
  // Tagesaufgabe
  // -------------------------------------------------------------------------
  const claimDailyReward = useCallback((): boolean => {
    let success = false;
    setGameState(prev => {
      if (!prev) return DEFAULT_GAME_STATE;
      const { state, claimed } = claimDailyChallenge(prev);
      if (!claimed) return prev;
      success = true;
      toast.success('Tagesaufgabe abgeschlossen!', {
        description: `+${claimed.reward.toLocaleString('de-DE')} Coins · +10 Diamanten`,
      });
      return state;
    });
    return success;
  }, [setGameState]);

  const dismissOfflineEarnings = useCallback(() => setOfflineEarnings(null), []);

  return (
    <GameContext.Provider value={{
      gameState: safeGameState,
      setGameState: setGameState as React.Dispatch<React.SetStateAction<GameState>>,
      isLoading,
      saveGame: saveGameStateImmediately,
      userId,
      resetGame,
      handlePrestige,
      canPrestige,
      prestigeReward,
      hireWorker,
      upgradeWorker,
      buyUpgrade,
      baseCPS,
      currentCPS,
      prestigeMultiplier,
      offlineEarnings,
      dismissOfflineEarnings,
      claimDailyReward,
    }}>
      {children}
    </GameContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useGame = () => {
  const context = useContext(GameContext);
  if (context === undefined) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};

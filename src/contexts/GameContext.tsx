import React, { createContext, useContext, ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { clearNotices, holdNotices, notifyGame } from '@/lib/notify';

import { GameState, UpgradeId } from '../types/game.types';
import { useSupabaseGameState, type ImportOutcome, type TabRole } from '../lib/persistence';
import { DEFAULT_GAME_STATE, XP_REWARDS } from '../constants/game.constants';
import { calculatePrestigeReward, applyPrestige, canPrestige as checkCanPrestige } from '../lib/prestige';
import { getWorkerUpgradeCost } from '../constants/workers.constants';
import { purchaseUpgrade } from '../lib/upgrades';
import {
  evaluateAchievements,
  getLevelUpDiamonds,
  grantXp,
  rolloverDailyChallenge,
  updateLoginStreak,
  claimDailyChallenge,
} from '../lib/progression';
import {
  playAchievementSound,
  playPrestigeSound,
  playUpgradeSound,
  setSoundEnabled,
  setHapticsEnabled,
} from '../lib/sounds';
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
  // Spielstand: Tab-Schutz und Import
  tabRole: TabRole;
  takeOverTab: () => Promise<void>;
  importState: (state: GameState) => ImportOutcome;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

const PERSISTENCE_LOAD_TOAST_ID = 'persistence-load-error';
const PERSISTENCE_SAVE_TOAST_ID = 'persistence-save-error';
const PERSISTENCE_FOREIGN_TOAST_ID = 'persistence-foreign-write';
/** Kürzere Abwesenheiten werden ohne "Willkommen zurück" gutgeschrieben. */
const OFFLINE_DIALOG_MIN_AWAY_MS = 5 * 60_000;
/** So oft prüft ein offener Tab, ob ein neuer Tag begonnen hat. */
const DAY_CHECK_INTERVAL_MS = 1000;

/**
 * Die Aktionen als reine Funktionen: unveränderte Referenz heißt "nicht möglich".
 */
function prestige(state: GameState): GameState {
  // Reset-Semantik liegt in lib/prestige und ist dort testbar.
  const reset = applyPrestige(state);
  return reset === state ? state : grantXp(reset, XP_REWARDS.PRESTIGE, false).state;
}

/** Tagesbezogene Werte zu Beginn einer Sitzung oder eines neuen Spiels. */
function startDay(state: GameState): GameState {
  return rolloverDailyChallenge(updateLoginStreak(state));
}

function hire(state: GameState, workerId: string): GameState {
  if ((state.workers[workerId] || 0) > 0) return state; // Already hired
  if (!canUnlockWorker(workerId, state.workers, state.prestigePoints)) return state;

  const cost = getWorkerUpgradeCost(workerId, 0);
  if (state.coins < cost) return state;

  return { ...state, coins: state.coins - cost, workers: { ...state.workers, [workerId]: 1 } };
}

function promote(state: GameState, workerId: string): GameState {
  const level = state.workers[workerId] || 0;
  if (level === 0) return state; // Not hired yet

  const cost = getWorkerUpgradeCost(workerId, level);
  if (!Number.isFinite(cost) || state.coins < cost) return state; // Max level oder zu teuer

  return { ...state, coins: state.coins - cost, workers: { ...state.workers, [workerId]: level + 1 } };
}

function upgrade(state: GameState, id: UpgradeId): GameState {
  const purchased = purchaseUpgrade(state, id);
  return purchased === state ? state : grantXp(purchased, XP_REWARDS.UPGRADE, false).state;
}

export const GameProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [gameState, setGameState, , isLoading, userId, saveGameStateImmediately, , lastSeenAt, persistence] =
    useSupabaseGameState(DEFAULT_GAME_STATE);

  const [offlineEarnings, setOfflineEarnings] = useState<number | null>(null);

  // -------------------------------------------------------------------------
  // Hinweise zum Spielstand: Laden fehlgeschlagen (dann wird nicht gespeichert)
  // und Speicherfehler (z. B. Browser-Speicher voll)
  // -------------------------------------------------------------------------
  const { loadError, canStartOver, saveError, startOver, tabRole, takeOverTab, importState, foreignWrite } = persistence;
  useEffect(() => {
    // Solange der Hinweis steht, darf ihn keine Erfolgsmeldung verdecken.
    holdNotices('load-error', loadError !== null);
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
    } else if (loadError === 'newer') {
      toast.error('Spielstand stammt aus einer neueren Version', {
        ...sticky,
        description: 'Er bleibt unverändert erhalten. Lade die Seite neu, um die aktuelle Version zu bekommen. Bis dahin wird nichts gespeichert.',
        action: reloadAction,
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
    if (!foreignWrite) return;
    holdNotices('foreign-write', true);
    toast.warning('Spielstand wird auch in einem anderen Tab gespeichert', {
      id: PERSISTENCE_FOREIGN_TOAST_ID,
      duration: Infinity,
      onDismiss: () => holdNotices('foreign-write', false),
      description:
        'Vermutlich ist dort noch eine ältere Version des Spiels offen. Schließe die anderen Tabs und lade diese Seite neu, sonst überschreiben sich die Stände.',
    });
  }, [foreignWrite]);

  useEffect(() => {
    if (!saveError) {
      holdNotices('save-error', false);
      return;
    }
    holdNotices('save-error', true);
    const release = () => holdNotices('save-error', false);
    toast.error('Speichern fehlgeschlagen', {
      id: PERSISTENCE_SAVE_TOAST_ID,
      onAutoClose: release,
      onDismiss: release,
      description: saveError === 'quota'
        ? 'Der Browser-Speicher ist voll. Dein Fortschritt wird gerade nicht gesichert.'
        : 'Dein Fortschritt konnte gerade nicht gesichert werden. Es wird weiter versucht.',
    });
  }, [saveError]);
  const sessionStartedRef = useRef(false);
  /** Der geladene Stand, bevor Offline-Ertrag und Login-Serie gebucht sind. */
  const preSessionStateRef = useRef<GameState | null>(null);

  // Ensure we always have a valid gameState (never null)
  const safeGameState = gameState ?? DEFAULT_GAME_STATE;

  // Aktueller Stand für Aktionen, die sofort wissen müssen, ob sie gelingen.
  const stateRef = useRef(safeGameState);
  useLayoutEffect(() => {
    stateRef.current = safeGameState;
  }, [safeGameState]);

  /**
   * Prüft eine Aktion am aktuellen Stand und bucht sie nur, wenn sie möglich ist.
   * Gebucht wird als funktionaler Updater, damit parallele Änderungen (Idle-Tick,
   * Spin) nicht überschrieben werden.
   */
  const commit = useCallback((action: (state: GameState) => GameState): boolean => {
    const current = stateRef.current;
    const next = action(current);
    if (next === current) return false;

    // Sofort nachführen, damit ein zweiter Aufruf vor dem Rendern richtig rechnet.
    stateRef.current = next;
    setGameState(prev => action(prev ?? DEFAULT_GAME_STATE));
    return true;
  }, [setGameState]);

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
    preSessionStateRef.current = stateRef.current;

    setGameState(prev => {
      if (!prev) return DEFAULT_GAME_STATE;

      const earned = lastSeenAt > 0 ? calculateOfflineEarnings(prev, lastSeenAt) : 0;
      if (earned > 0 && Date.now() - lastSeenAt >= OFFLINE_DIALOG_MIN_AWAY_MS) {
        setOfflineEarnings(earned);
      }

      let next: GameState = earned > 0
        ? {
            ...prev,
            coins: prev.coins + earned,
            totalEarnings: prev.totalEarnings + earned,
            lifetimeEarnings: (prev.lifetimeEarnings ?? 0) + earned,
          }
        : prev;

      next = startDay(next);
      next = { ...next, lastTimestamp: Date.now() };
      return next;
    });
  }, [isLoading, lastSeenAt, setGameState]);

  // -------------------------------------------------------------------------
  // Tageswechsel im laufenden Tab
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (isLoading) return;
    const timer = setInterval(() => {
      // Nur bei einem neuen Tag schreiben, sonst rendert alles jede Sekunde.
      if (rolloverDailyChallenge(stateRef.current) === stateRef.current) return;
      setGameState(prev => rolloverDailyChallenge(prev ?? DEFAULT_GAME_STATE));
    }, DAY_CHECK_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isLoading, setGameState]);

  // -------------------------------------------------------------------------
  // Achievements zentral auswerten, sobald sich der State ändert
  // -------------------------------------------------------------------------
  useEffect(() => {
    // Erst nach dem Sitzungsstart: sonst fehlen Offline-Ertrag und Login-Serie
    // im geprüften Stand.
    if (isLoading || safeGameState === preSessionStateRef.current) return;

    const { unlocked } = evaluateAchievements(safeGameState);
    if (unlocked.length === 0) return;

    setGameState(prev => evaluateAchievements(prev ?? DEFAULT_GAME_STATE).state);
    playAchievementSound();
    notifyGame(
      ...unlocked.map((achievement) => {
        const reward = `+${achievement.rewardCoins.toLocaleString('de-DE')} Coins`;
        return {
          kind: 'achievement' as const,
          title: `Erfolg: ${achievement.title}`,
          description: `${achievement.description} · ${reward}`,
          short: reward,
        };
      }),
    );
  }, [safeGameState, isLoading, setGameState]);

  // -------------------------------------------------------------------------
  // Level-Ups melden, egal woher die XP kommen (Spin, Kauf, Erfolg, Prestige)
  // -------------------------------------------------------------------------
  /** null, solange der Spielstand lädt: das geladene Level ist kein Aufstieg. */
  const seenLevelRef = useRef<number | null>(null);
  useEffect(() => {
    if (isLoading) return;
    const level = safeGameState.level ?? 1;
    const seen = seenLevelRef.current;
    seenLevelRef.current = level;
    if (seen === null || level <= seen) return;

    let diamonds = 0;
    for (let reached = seen + 1; reached <= level; reached++) diamonds += getLevelUpDiamonds(reached);
    notifyGame({ title: `Level ${level} erreicht!`, description: `+${diamonds} Diamanten` });
    playUpgradeSound();
  }, [safeGameState.level, isLoading]);

  const resetGame = useCallback(() => {
    // Der Sitzungsstart läuft nicht erneut, also beginnt der Tag hier.
    const fresh = startDay({ ...DEFAULT_GAME_STATE, lastTimestamp: Date.now() });
    stateRef.current = fresh;
    clearNotices();
    setOfflineEarnings(null);
    setGameState(fresh);
  }, [setGameState]);

  // -------------------------------------------------------------------------
  // Prestige — eine einzige Implementierung, mit Mindestanforderung
  // -------------------------------------------------------------------------
  const canPrestige = checkCanPrestige(safeGameState);
  const prestigeReward = canPrestige ? calculatePrestigeReward(safeGameState.totalEarnings ?? 0) : 0;

  const handlePrestige = useCallback((): boolean => {
    const success = commit(prestige);
    if (success) {
      playPrestigeSound();
      notifyGame({ title: 'Prestige!', description: 'Dein Imperium startet mit dauerhaftem Bonus neu.' });
    }
    return success;
  }, [commit]);

  // -------------------------------------------------------------------------
  // Worker
  // -------------------------------------------------------------------------
  const hireWorker = useCallback((workerId: string): boolean => {
    const success = commit(state => hire(state, workerId));
    if (success) playUpgradeSound();
    return success;
  }, [commit]);

  const upgradeWorker = useCallback((workerId: string): boolean => {
    const success = commit(state => promote(state, workerId));
    if (success) playUpgradeSound();
    return success;
  }, [commit]);

  // -------------------------------------------------------------------------
  // Upgrades
  // -------------------------------------------------------------------------
  const buyUpgrade = useCallback((id: UpgradeId): boolean => {
    const success = commit(state => upgrade(state, id));
    if (success) playUpgradeSound();
    return success;
  }, [commit]);

  // -------------------------------------------------------------------------
  // Tagesaufgabe
  // -------------------------------------------------------------------------
  const claimDailyReward = useCallback((): boolean => {
    const { claimed } = claimDailyChallenge(stateRef.current);
    if (!claimed) return false;

    commit(state => claimDailyChallenge(state).state);
    notifyGame({
      title: 'Tagesaufgabe abgeschlossen!',
      description: `+${claimed.reward.toLocaleString('de-DE')} Coins · +10 Diamanten`,
    });
    return true;
  }, [commit]);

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
      tabRole,
      takeOverTab,
      importState,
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

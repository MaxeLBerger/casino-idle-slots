import { useState } from 'react';

import { getAssetPath, formatNumber } from '@/lib/utils';
import type { GameState } from '@/types/game.types';

interface StartScreenProps {
  gameState: GameState;
  coinsPerSecond: number;
  onContinue: () => void;
  onNewGame: () => void;
}

/** Titelbild vor dem Spiel: weiterspielen oder bewusst neu anfangen. */
export function StartScreen({ gameState, coinsPerSecond, onContinue, onNewGame }: StartScreenProps) {
  const [confirming, setConfirming] = useState(false);
  const returning = gameState.hasCompletedOnboarding;

  return (
    <main
      className="flex h-screen w-full flex-col items-center justify-center gap-8 overflow-y-auto bg-cover bg-center px-6 text-white"
      style={{
        backgroundImage: `linear-gradient(rgba(5,2,20,0.55), rgba(5,2,20,0.95)), url(${getAssetPath('/assets/buildings/map_background.webp')})`,
      }}
    >
      <div className="text-center">
        <h1 className="orbitron text-4xl font-black uppercase tracking-[0.15em] text-amber-300 drop-shadow-[0_0_24px_rgba(251,191,36,0.6)] sm:text-6xl">
          Casino Idle Slots
        </h1>
        <p className="mt-3 text-sm text-white/70">Vom ersten Dreh zum eigenen Casino-Viertel.</p>
      </div>

      <div className="flex w-full max-w-xs flex-col gap-3">
        <button type="button" autoFocus onClick={onContinue} className="spin-button">
          {returning ? 'Weiterspielen' : 'Spiel starten'}
        </button>

        {returning && (
          <>
            <p className="text-center text-xs text-white/60">
              Level {gameState.level} · {formatNumber(gameState.coins)} Coins · {formatNumber(coinsPerSecond)}/s ·
              Prestige {gameState.prestigePoints}
            </p>
            {confirming ? (
              <div className="rounded-2xl border border-red-400/40 bg-black/60 p-3 text-center">
                <p className="text-sm text-white/80">Dein gesamter Spielstand wird gelöscht.</p>
                <div className="mt-2 flex justify-center gap-2">
                  <button type="button" className="chip" onClick={() => setConfirming(false)}>
                    Abbrechen
                  </button>
                  <button type="button" className="chip !border-red-400 !text-red-300" onClick={onNewGame}>
                    Löschen
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="chip" onClick={() => setConfirming(true)}>
                Neues Spiel
              </button>
            )}
          </>
        )}
      </div>
    </main>
  );
}

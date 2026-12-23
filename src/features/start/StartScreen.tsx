import { useState } from 'react';

import { GameButton } from '@/components/game/GameButton';
import { Chip } from '@/components/game/Chip';
import { CITY_IMAGE } from '@/constants/city.constants';
import { getAssetPath, formatHudNumber } from '@/lib/utils';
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
      className="flex h-dvh w-full flex-col items-center justify-end gap-7 overflow-y-auto bg-background bg-cover bg-[position:50%_30%] px-6 pt-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-snow"
      style={{
        backgroundImage: `var(--scrim-start), url(${getAssetPath(CITY_IMAGE)})`,
      }}
    >
      <div className="text-center">
        <h1 className="title-sign">
          Casino Idle Slots
        </h1>
        <p className="mt-4 text-base text-snow/90">Vom ersten Dreh zum eigenen Casino-Viertel.</p>
      </div>

      <div className="flex w-full max-w-xs flex-col gap-3">
        <GameButton size="lg" autoFocus onClick={onContinue} className="min-h-15 w-full text-2xl">
          {returning ? 'Weiterspielen' : 'Spiel starten'}
        </GameButton>

        {returning && (
          <>
            <p className="text-center text-sm text-snow/85">
              Level {gameState.level}, {formatHudNumber(gameState.coins)} Coins, {formatHudNumber(coinsPerSecond)} / Sek.
            </p>
            {confirming ? (
              <div className="rounded-2xl border border-danger-400/40 bg-void/60 p-3 text-center">
                <p className="text-sm text-snow/80">Dein gesamter Spielstand wird gelöscht.</p>
                <div className="mt-2 flex justify-center gap-2">
                  <Chip onClick={() => setConfirming(false)}>Abbrechen</Chip>
                  <Chip tone="danger" onClick={onNewGame}>
                    Löschen
                  </Chip>
                </div>
              </div>
            ) : (
              <Chip onClick={() => setConfirming(true)}>Neues Spiel</Chip>
            )}
          </>
        )}
      </div>
    </main>
  );
}

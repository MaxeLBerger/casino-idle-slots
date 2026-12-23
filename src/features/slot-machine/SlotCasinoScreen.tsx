import { useEffect, useState } from 'react';

import { MAP_BUILDINGS } from '@/constants/map.constants';
import { SLOT_MACHINE_CONFIGS } from '@/constants/slot.constants';
import { useGame } from '@/contexts/GameContext';
import { useSlotMachine } from '@/hooks/useSlotMachine';
import { SpinResultOverlay } from '@/components/overlays/SpinResultOverlay';
import { ScreenShell } from '@/components/game/ScreenShell';
import { formatAmount, formatNumber, getAssetPath } from '@/lib/utils';
import { Paytable } from './Paytable';
import { SlotReels } from './SlotReels';
import { WinStrip } from './WinStrip';
import { describeWin } from './win-text';

/** Minus oder Plus als Strich-Grafik (ein Icon-Paket nur dafür wäre deutlich größer). */
function StepIcon({ plus }: { plus: boolean }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round">
      <path d={plus ? 'M3 8h10M8 3v10' : 'M3 8h10'} />
    </svg>
  );
}

export function SlotCasinoScreen() {
  const { gameState, setGameState } = useGame();
  const {
    spin, isSpinning, autoSpin, setAutoSpin,
    lastWin, lastWinTier, lastWinMultiplier, lastWinSymbol, lastWinMatched,
    reels, currentBet, betOptions, revealed,
  } = useSlotMachine();
  const [spinCount, setSpinCount] = useState(0);

  const machine = SLOT_MACHINE_CONFIGS[gameState.currentSlotMachine ?? 0] ?? SLOT_MACHINE_CONFIGS[0];
  const name = MAP_BUILDINGS.find(b => b.slotMachineIndex === (gameState.currentSlotMachine ?? 0))?.name ?? machine.name;
  const canSpin = gameState.coins >= currentBet && !isSpinning;
  const autoRounds = gameState.preferences.autoSpinBatchSize ?? 10;

  const handleSpin = () => {
    if (!canSpin) return;
    setSpinCount(count => count + 1);
    void spin(currentBet);
  };

  // Leertaste dreht, wenn gerade kein Bedienelement den Fokus hat.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return;
      if ((event.target as HTMLElement).closest('button, input, summary, [role="switch"], [role="dialog"]')) return;
      event.preventDefault();
      if (canSpin) {
        setSpinCount(count => count + 1);
        void spin(currentBet);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canSpin, currentBet, spin]);

  const betIndex = Math.max(0, betOptions.indexOf(currentBet));
  const lowerBet = betOptions[betIndex - 1];
  const higherBet = betOptions[betIndex + 1];
  const setBet = (bet: number | undefined) => {
    if (bet === undefined || isSpinning) return;
    setGameState(prev => ({ ...prev, currentBet: bet }));
  };

  const message = isSpinning && !revealed
    ? 'Walzen laufen'
    : revealed
      ? 'Kein Gewinn'
      : gameState.coins < currentBet
        ? 'Zu wenig Coins'
        : 'Viel Glück';
  const lineHit = lastWin > 0;

  return (
    <div
      className="slot-room"
      data-tier={machine.tier}
      style={{
        ['--reels' as string]: machine.reels,
        backgroundImage: `var(--scrim-slot), url(${getAssetPath(`${machine.assetBasePath}/${machine.backgroundImage}`)})`,
      }}
    >
      <ScreenShell bare width="full">
        <div className="slot-layout">
          <div className="cabinet">
            <div className="cabinet-sign">
              <span aria-hidden className="bulbs" />
              <h1>{name}</h1>
              <span aria-hidden className="bulbs bulbs-off" />
            </div>
            <div className="cabinet-frame">
              <SlotReels tier={machine.tier} pool={machine.symbols} reels={reels} hit={lineHit} />
              <WinStrip
                win={lastWin}
                detail={describeWin(machine, lastWinSymbol, lastWinMatched, lastWinMultiplier)}
                message={message}
              />
            </div>
          </div>

          {lastWin > 0 && (
            <SpinResultOverlay
              key={spinCount}
              winAmount={lastWin}
              winTier={lastWinTier}
              multiplier={lastWinMultiplier}
            />
          )}

          <Paytable machine={machine} name={name} bet={currentBet} />

          {/* Bedienpult: unten im Daumenbereich, auch wenn der Automat scrollt. */}
          <div className="slot-deck">
            <div className="slot-deck-side">
              <div role="group" aria-labelledby="slot-bet-label" className="slot-stepper">
                {/* aria-disabled statt disabled: der Fokus bleibt auf dem Knopf, auch am Rand. */}
                <button
                  type="button"
                  aria-label="Einsatz senken"
                  aria-disabled={lowerBet === undefined || isSpinning}
                  onClick={() => setBet(lowerBet)}
                >
                  <StepIcon plus={false} />
                </button>
                <output aria-live="polite">{formatNumber(currentBet)}</output>
                <button
                  type="button"
                  aria-label="Einsatz erhöhen"
                  aria-disabled={higherBet === undefined || isSpinning}
                  onClick={() => setBet(higherBet)}
                >
                  <StepIcon plus />
                </button>
              </div>
              <span id="slot-bet-label">Einsatz</span>
            </div>

            {/* aria-disabled statt disabled: sonst verliert der Knopf beim Drehen den Tastaturfokus. */}
            <button type="button" onClick={handleSpin} aria-disabled={!canSpin} className="spin-orb">
              Drehen
              <span className="sr-only"> für {formatAmount(currentBet)} Coins</span>
            </button>

            <div className="slot-deck-side">
              <button
                type="button"
                role="switch"
                aria-checked={autoSpin}
                aria-label={`Auto-Spin, ${autoRounds} Runden`}
                onClick={() => setAutoSpin(!autoSpin)}
                className="slot-auto"
              >
                {autoSpin ? 'Stopp' : `Auto ${autoRounds}`}
              </button>
              <span aria-hidden>Serie</span>
            </div>
          </div>
        </div>
      </ScreenShell>
    </div>
  );
}

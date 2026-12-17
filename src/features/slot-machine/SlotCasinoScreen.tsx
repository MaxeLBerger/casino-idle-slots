import { useEffect, useState } from 'react';

import { SLOT_MACHINE_CONFIGS } from '@/constants/slot.constants';
import { useGame } from '@/contexts/GameContext';
import { useSlotMachine } from '@/hooks/useSlotMachine';
import { SpinResultOverlay } from '@/components/overlays/SpinResultOverlay';
import { Switch } from '@/components/ui/switch';
import { ScreenHeader, ScreenShell } from '@/components/game/ScreenShell';
import { GameButton } from '@/components/game/GameButton';
import { CurrencyPill } from '@/components/game/CurrencyPill';
import { formatNumber, getAssetPath } from '@/lib/utils';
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
    ? 'Die Walzen drehen …'
    : revealed
      ? 'Kein Gewinn'
      : gameState.coins < currentBet
        ? 'Zu wenig Coins für diesen Einsatz'
        : `${machine.reels} gleiche Symbole gewinnen`;
  const lineHit = lastWin > 0 && lastWinMatched >= machine.reels;

  return (
    <ScreenShell bare width="full">
      <div
        className="flex min-h-full flex-col bg-cover bg-center"
        style={{
          backgroundImage: `var(--scrim-slot), url(${getAssetPath(`${machine.assetBasePath}/${machine.backgroundImage}`)})`,
        }}
      >
        <div className="slot-layout mx-auto flex w-full max-w-xl flex-1 flex-col gap-3 px-3 pt-3">
          <ScreenHeader
            compactBack
            align="center"
            className="mb-0 max-sm:grid-cols-[auto_minmax(0,1fr)_auto] lg:col-span-2"
            title={
              <span className="orbitron block min-w-0 text-balance break-words text-sm leading-tight font-black uppercase tracking-[0.08em] text-gold-300 drop-shadow-glow-gold-md min-[390px]:text-lg min-[390px]:tracking-[0.12em] sm:text-2xl">
                {machine.name}
              </span>
            }
            action={
              <>
                {/* Unter 390 px die kompakte Pille, damit der Name des Automaten Platz hat. */}
                <CurrencyPill currency="coins" value={gameState.coins} size="sm" className="min-[390px]:hidden" />
                <CurrencyPill currency="coins" value={gameState.coins} size="lg" className="hidden min-[390px]:flex" />
              </>
            }
          />

          <div className="cabinet relative">
            <div className="marquee" aria-hidden />
            <SlotReels tier={machine.tier} pool={machine.symbols} reels={reels} hit={lastWin > 0} />
            <WinStrip
              win={lastWin}
              detail={describeWin(machine, lastWinSymbol, lastWinMatched, lastWinMultiplier)}
              message={message}
            />

            {lastWin > 0 && (
              <SpinResultOverlay
                key={spinCount}
                winAmount={lastWin}
                winTier={lastWinTier}
                multiplier={lastWinMultiplier}
              />
            )}
          </div>

          <div className="slot-panel flex flex-1 flex-col gap-3">
            <Paytable machine={machine} highlight={lineHit ? lastWinSymbol : null} />

            {/* Bedienpult: auf dem Handy unten im Daumenbereich, auch wenn der Automat scrollt. */}
            <div className="slot-deck">
              <div className="slot-deck-side items-start">
                <span id="slot-bet-label" className="slot-deck-label">Einsatz</span>
                <div role="group" aria-labelledby="slot-bet-label" className="slot-stepper">
                  {/* aria-disabled statt disabled: der Fokus bleibt auf dem Knopf, auch am Rand. */}
                  <GameButton
                    variant="ghost"
                    size="icon"
                    aria-label="Einsatz senken"
                    aria-disabled={lowerBet === undefined || isSpinning}
                    onClick={() => setBet(lowerBet)}
                    className="rounded-lg"
                  >
                    <StepIcon plus={false} />
                  </GameButton>
                  <output aria-live="polite" className="min-w-9 px-0.5 text-center text-base font-bold text-gold-300">
                    {formatNumber(currentBet)}
                  </output>
                  <GameButton
                    variant="ghost"
                    size="icon"
                    aria-label="Einsatz erhöhen"
                    aria-disabled={higherBet === undefined || isSpinning}
                    onClick={() => setBet(higherBet)}
                    className="rounded-lg"
                  >
                    <StepIcon plus />
                  </GameButton>
                </div>
              </div>

              {/* aria-disabled statt disabled: sonst verliert der Knopf beim Drehen den Tastaturfokus. */}
              <button type="button" onClick={handleSpin} aria-disabled={!canSpin} className="spin-orb">
                Drehen
                <span className="sr-only"> für {formatNumber(currentBet)} Coins</span>
              </button>

              <div className="slot-deck-side items-end">
                <span className="slot-deck-label">{autoRounds} Runden</span>
                <label className="slot-auto">
                  <Switch
                    checked={autoSpin}
                    onCheckedChange={setAutoSpin}
                    aria-label={`Auto-Spin, ${autoRounds} Runden`}
                  />
                  <span className="slot-auto-text text-sm font-semibold text-snow/90">Auto</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ScreenShell>
  );
}

import { useEffect, useState } from 'react';

import { SLOT_MACHINE_CONFIGS } from '@/constants/slot.constants';
import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants';
import { useGame } from '@/contexts/GameContext';
import { useSlotMachine } from '@/hooks/useSlotMachine';
import { SpinResultOverlay } from '@/components/overlays/SpinResultOverlay';
import { Switch } from '@/components/ui/switch';
import { BackButton } from '@/components/ui/BackButton';
import { AssetImage } from '@/components/ui/asset-image';
import { cn, formatNumber, getAssetPath } from '@/lib/utils';
import { Paytable } from './Paytable';
import { SlotReels } from './SlotReels';

const VOLATILITY = { low: 'niedrig', medium: 'mittel', high: 'hoch', extreme: 'extrem' } as const;

export function SlotCasinoScreen() {
  const { gameState, setGameState } = useGame();
  const { spin, isSpinning, lastWin, lastWinTier, lastWinMultiplier, reels, currentBet, betOptions, revealed } =
    useSlotMachine();
  const [spinCount, setSpinCount] = useState(0);

  const machine = SLOT_MACHINE_CONFIGS[gameState.currentSlotMachine ?? 0] ?? SLOT_MACHINE_CONFIGS[0];
  const autoSpin = gameState.preferences.autoSpinEnabled;
  const canSpin = gameState.coins >= currentBet && !isSpinning;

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

  const update = (patch: { currentBet?: number; autoSpinEnabled?: boolean }) => {
    setGameState(prev => ({
      ...prev,
      currentBet: patch.currentBet ?? prev.currentBet,
      preferences: {
        ...prev.preferences,
        autoSpinEnabled: patch.autoSpinEnabled ?? prev.preferences.autoSpinEnabled,
      },
    }));
  };

  const message = isSpinning && !revealed
    ? 'Die Walzen drehen …'
    : lastWin > 0
      ? `Gewinn: +${formatNumber(lastWin)}`
      : revealed
        ? 'Kein Gewinn'
        : gameState.coins < currentBet
        ? 'Zu wenig Coins für diesen Einsatz'
        : `${machine.reels} gleiche Symbole gewinnen`;

  return (
    <div className="h-full overflow-y-auto overscroll-contain">
      <div
        className="min-h-full bg-cover bg-center"
        style={{
          backgroundImage: `linear-gradient(rgba(3,1,13,0.82), rgba(5,3,23,0.94)), url(${getAssetPath(`${machine.assetBasePath}/${machine.backgroundImage}`)})`,
        }}
      >
        <div className="mx-auto flex w-full max-w-xl flex-col gap-3 px-3 py-3">
          <div className="flex items-center justify-between">
            <BackButton />
            <p className="text-xs text-white/50">
              Serie {gameState.winStreak} · Volatilität {VOLATILITY[machine.payoutProfile.volatility]}
            </p>
          </div>

          <div className="cabinet relative">
            <div className="marquee">
              <h1 className="orbitron text-lg font-black uppercase tracking-[0.2em] text-amber-200 sm:text-2xl">
                {machine.name}
              </h1>
            </div>

            <SlotReels tier={machine.tier} pool={machine.symbols} reels={reels} />

            <p
              aria-live="polite"
              className={cn('win-meter', lastWin > 0 && 'win-meter-hit')}
            >
              {message}
            </p>

            {lastWin > 0 && (
              <SpinResultOverlay
                key={spinCount}
                winAmount={lastWin}
                winTier={lastWinTier}
                multiplier={lastWinMultiplier}
              />
            )}
          </div>

          <div className="flex justify-center gap-2" role="group" aria-label="Einsatz">
            {betOptions.map(bet => (
              <button
                key={bet}
                type="button"
                disabled={isSpinning}
                aria-pressed={currentBet === bet}
                onClick={() => update({ currentBet: bet })}
                className={cn('chip', currentBet === bet && 'chip-active')}
              >
                {formatNumber(bet)}
              </button>
            ))}
          </div>

          <button type="button" onClick={handleSpin} disabled={!canSpin} className="spin-button">
            <span>Drehen</span>
            <span className="flex items-center gap-1 text-sm font-semibold">
              <AssetImage src={CURRENCY_ICON_ASSETS.coins} alt="" className="h-5 w-5" />
              {formatNumber(currentBet)}
            </span>
          </button>

          <label className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/40 px-4 py-3">
            <span className="text-sm font-semibold text-white/80">
              Auto-Spin ({gameState.preferences.autoSpinBatchSize ?? 10} Runden)
            </span>
            <Switch checked={autoSpin} onCheckedChange={checked => update({ autoSpinEnabled: checked })} />
          </label>

          <Paytable machine={machine} bet={currentBet} />
        </div>
      </div>
    </div>
  );
}

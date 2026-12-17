import { CaretRight, Flag } from '@phosphor-icons/react';

import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { GOALS, getNextGoal } from '@/lib/goals';
import { formatNumber } from '@/lib/utils';

/** Nächstes Ziel und laufendes Einkommen über der Stadtkarte. */
export function MapHud() {
  const { gameState, setGameState, currentCPS } = useGame();
  const { navigateTo } = useNavigation();
  const status = getNextGoal(gameState);

  const open = () => {
    if (!status) return;
    const index = status.goal.slotMachineIndex;
    if (index !== undefined) setGameState(prev => ({ ...prev, currentSlotMachine: index }));
    navigateTo(status.goal.screen);
  };

  return (
    <div className="absolute inset-x-2 top-2 z-[70] flex flex-col gap-1.5">
      {status ? (
        <button
          type="button"
          onClick={open}
          className="rounded-2xl border border-gold-300/40 bg-surface-hud/95 px-3 py-2 text-left shadow-lg transition-colors hover:border-gold-300"
        >
          <span className="flex items-center gap-2">
            <Flag size={16} weight="fill" className="shrink-0 text-gold-300" />
            <span className="flex-1 text-sm font-bold text-snow">{status.goal.title}</span>
            <CaretRight size={14} className="shrink-0 text-snow/60" />
          </span>
          <span className="block text-1xs text-snow/60">{status.goal.hint}</span>
          <span className="mt-1.5 flex items-center gap-2">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-snow/10">
              <span
                className="block h-full rounded-full bg-gold-300 transition-[width] duration-500"
                style={{ width: `${status.progress * 100}%` }}
              />
            </span>
            <span className="text-2xs tabular-nums text-snow/60">
              {formatNumber(status.current)} / {formatNumber(status.goal.target)} · Ziel {status.step} von {GOALS.length}
            </span>
          </span>
        </button>
      ) : (
        <p className="rounded-2xl border border-gold-300/40 bg-surface-hud/95 px-3 py-2 text-center text-sm font-bold text-gold-300">
          Alle Häuser gehören dir.
        </p>
      )}
      <p className="self-center rounded-full bg-void/60 px-3 py-0.5 text-1xs text-snow/80">
        {currentCPS > 0 ? `Dein Personal verdient ${formatNumber(currentCPS)} Coins/s` : 'Noch arbeitet niemand für dich'}
      </p>
    </div>
  );
}

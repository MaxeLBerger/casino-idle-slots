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
          className="rounded-2xl border border-amber-300/40 bg-[#14082e]/95 px-3 py-2 text-left shadow-lg transition-colors hover:border-amber-300"
        >
          <span className="flex items-center gap-2">
            <Flag size={16} weight="fill" className="shrink-0 text-amber-300" />
            <span className="flex-1 text-sm font-bold text-white">{status.goal.title}</span>
            <CaretRight size={14} className="shrink-0 text-white/60" />
          </span>
          <span className="block text-[11px] text-white/60">{status.goal.hint}</span>
          <span className="mt-1.5 flex items-center gap-2">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <span
                className="block h-full rounded-full bg-amber-300 transition-[width] duration-500"
                style={{ width: `${status.progress * 100}%` }}
              />
            </span>
            <span className="text-[10px] tabular-nums text-white/60">
              {formatNumber(status.current)} / {formatNumber(status.goal.target)} · Ziel {status.step} von {GOALS.length}
            </span>
          </span>
        </button>
      ) : (
        <p className="rounded-2xl border border-amber-300/40 bg-[#14082e]/95 px-3 py-2 text-center text-sm font-bold text-amber-300">
          Alle Häuser gehören dir.
        </p>
      )}
      <p className="self-center rounded-full bg-black/60 px-3 py-0.5 text-[11px] text-white/80">
        {currentCPS > 0 ? `Dein Personal verdient ${formatNumber(currentCPS)} Coins/s` : 'Noch arbeitet niemand für dich'}
      </p>
    </div>
  );
}

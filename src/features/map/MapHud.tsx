import { AssetImage } from '@/components/ui/asset-image';
import { UI_ICON_ASSETS } from '@/constants/ui.constants';
import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { GOALS, getNextGoal } from '@/lib/goals';
import { formatHudNumber } from '@/lib/utils';

/**
 * Nächstes Ziel als Leiste am Fuß der Stadt: Titel, Fortschritt, "9 / 10". Öffnet man die
 * Infokarte eines Hauses, tritt sie an diese Stelle.
 */
export function MapHud() {
  const { gameState, setGameState } = useGame();
  const { navigateTo } = useNavigation();
  const status = getNextGoal(gameState);

  const open = () => {
    if (!status) return;
    const index = status.goal.slotMachineIndex;
    if (index !== undefined) setGameState(prev => ({ ...prev, currentSlotMachine: index }));
    navigateTo(status.goal.screen);
  };

  const frame = 'city-card mx-auto flex w-full max-w-[460px] items-center gap-3 rounded-2xl px-3';

  if (!status) {
    return <p className={`${frame} min-h-12 justify-center font-semibold text-gold-400`}>Alle Häuser gehören dir.</p>;
  }

  return (
    <button type="button" onClick={open} className={`${frame} min-h-13 py-1.5 text-left hover:bg-card`}>
      <AssetImage src={UI_ICON_ASSETS.prestigeNav} alt="" className="h-9 w-9 shrink-0 object-contain" />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="font-display text-lg leading-none font-bold">
          <span className="sr-only">Nächstes Ziel: </span>
          {status.goal.title}
        </span>
        {/* Im Knopf nur Bild: der Stand steht als Text "9 / 10" daneben. */}
        <span aria-hidden className="city-progress">
          <span style={{ width: `${status.progress * 100}%` }} />
        </span>
        <span className="sr-only">
          {status.goal.hint} Ziel {status.step} von {GOALS.length}.
        </span>
      </span>
      <span className="shrink-0 whitespace-nowrap font-display text-lg font-bold">
        {formatHudNumber(status.current)} / {formatHudNumber(status.goal.target)}
      </span>
    </button>
  );
}

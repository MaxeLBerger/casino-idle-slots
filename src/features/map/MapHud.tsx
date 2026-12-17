import { AssetImage } from '@/components/ui/asset-image';
import { UI_ICON_ASSETS } from '@/constants/ui.constants';
import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { GOALS, getNextGoal } from '@/lib/goals';
import { formatHudNumber } from '@/lib/utils';

/**
 * Nächstes Ziel als Leiste unter der Karte (Mockup A): Titel, Fortschritt, "9 / 10". Steht im
 * Fluss unter dem Gebäudefeld und verdeckt deshalb kein Gebäude. Das Einkommen pro Sekunde zeigt
 * jetzt die Coins-Pille der Kopfleiste.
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

  const frame =
    'mx-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-gold-300/30 bg-surface-hud/90 px-3 py-2 shadow-lg backdrop-blur-sm';

  return (
    <div className="relative z-[70] shrink-0 px-3 pb-3 pt-1">
      {status ? (
        <button type="button" onClick={open} className={`${frame} min-h-14 text-left transition-colors hover:border-gold-300`}>
          {/* Dieselbe Medaille wie "Lounge" in der Leiste unten: kein zusätzlicher Request */}
          <AssetImage src={UI_ICON_ASSETS.prestigeNav} alt="" className="h-10 w-10 shrink-0 object-contain" />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="text-sm font-bold leading-tight text-snow">Ziel: {status.goal.title}</span>
            {/* Im Knopf nur Bild: der Stand steht als Text "9 / 10" daneben. */}
            <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-snow/10">
              <span
                className="block h-full rounded-full bg-gold-300 transition-[width] duration-500"
                style={{ width: `${status.progress * 100}%` }}
              />
            </span>
            <span className="sr-only">
              {status.goal.hint} Ziel {status.step} von {GOALS.length}.
            </span>
          </span>
          <span className="shrink-0 whitespace-nowrap text-sm font-bold tabular-nums text-snow">
            {formatHudNumber(status.current)} / {formatHudNumber(status.goal.target)}
          </span>
        </button>
      ) : (
        <p className={`${frame} justify-center text-sm font-bold text-gold-300`}>Alle Häuser gehören dir.</p>
      )}
    </div>
  );
}

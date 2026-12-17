import { memo } from 'react';

import { AssetImage } from '@/components/ui/asset-image';
import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { hasAffordableWorker } from '@/lib/map-status';
import { cn } from '@/lib/utils';
import type { GameScreen } from '@/types/navigation.types';
import { NAV_DESTINATIONS } from '@/constants/navigation.constants';

/**
 * Navigation unten nach Mockup A: fünf Ziele im Daumenbereich. Der Punkt an "Personal" erscheint,
 * sobald eine Kraft eingestellt oder ausgebaut werden kann (dieselbe Regel wie "Ausbau möglich"
 * auf der Karte).
 */
export function BottomNav() {
  const { gameState } = useGame();
  const { currentScreen, navigateTo } = useNavigation();
  // Nur dieser Wahrheitswert hängt am Spielstand: die Leiste selbst rendert nicht bei jedem Tick neu.
  return <NavItems current={currentScreen} navigateTo={navigateTo} workerReady={hasAffordableWorker(gameState)} />;
}

interface NavItemsProps {
  current: GameScreen;
  navigateTo: (screen: GameScreen) => void;
  workerReady: boolean;
}

const NavItems = memo(function NavItems({ current, navigateTo, workerReady }: NavItemsProps) {
  return (
    <nav
      aria-label="Hauptnavigation"
      className="relative z-40 h-[var(--nav-h)] shrink-0 border-t border-border/50 bg-background/95 backdrop-blur-md"
    >
      <ul className="mx-auto flex h-full max-w-xl items-stretch gap-1 px-2 py-1.5">
        {NAV_DESTINATIONS.map((item) => {
          const active = current === item.screen;
          const dot = item.screen === 'WORKERS_HQ' && workerReady;
          return (
            <li key={item.screen} className="flex min-w-0 flex-1">
              <button
                type="button"
                onClick={() => navigateTo(item.screen)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'focus-inset flex min-h-11 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold transition-colors',
                  active ? 'bg-card text-gold-300' : 'text-snow/80 hover:bg-card/60 hover:text-snow',
                )}
              >
                <span className="relative">
                  <AssetImage src={item.icon} alt="" className="h-6 w-6 object-contain" />
                  {dot && (
                    <span
                      aria-hidden
                      className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-notify"
                    />
                  )}
                </span>
                <span className="max-w-full truncate">
                  {item.short}
                  {dot && <span className="sr-only">, Ausbau möglich</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
});

/** Prestige über die geroutete Lounge: nach dem Bestätigen genau ein Schritt zurück. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ScreenRouter } from '@/components/layout/ScreenRouter';
import { GameProvider, useGame } from '@/contexts/GameContext';
import { NavigationProvider, useNavigation } from '@/contexts/NavigationContext';
import { ACHIEVEMENTS } from '@/lib/achievements';
import { advance, flush, useFixedClock, writeSave } from '@/test/helpers';

vi.mock('@/lib/supabase', () => ({ isDemoMode: true, supabase: null, hasBackendFeatures: false }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() } }));

let nav: ReturnType<typeof useNavigation>;
let game: ReturnType<typeof useGame>;

function Probe() {
  const navigation = useNavigation();
  const context = useGame();
  useEffect(() => {
    nav = navigation;
    game = context;
  });
  // Die Lounge erst zeigen, wenn sie das Ziel ist; die anderen Screens braucht der Test nicht.
  return navigation.currentScreen === 'PRESTIGE_LOUNGE' ? <ScreenRouter /> : null;
}

beforeEach(() => useFixedClock());
afterEach(() => vi.useRealTimers());

describe('Prestige in der Lounge', () => {
  it('geht nach dem Bestätigen genau einen Bildschirm zurück', async () => {
    writeSave({ unlockedAchievements: ACHIEVEMENTS.map(a => a.id), totalEarnings: 25_000 });
    render(
      <GameProvider>
        <NavigationProvider>
          <Probe />
        </NavigationProvider>
      </GameProvider>,
    );
    await flush();
    act(() => nav.navigateTo('CITY_MAP'));
    act(() => nav.navigateTo('WORKERS_HQ'));
    act(() => nav.navigateTo('PRESTIGE_LOUNGE'));

    fireEvent.click(screen.getByRole('button', { name: /Jetzt Prestige machen/ }));
    await advance(1000);
    fireEvent.click(screen.getByRole('button', { name: /Zurücksetzen bestätigen/ }));
    await flush();

    expect(game.gameState.prestigeLevel).toBe(1);
    expect(nav.currentScreen).toBe('WORKERS_HQ');
    expect(nav.history.map(entry => entry.screen)).toEqual(['CITY_MAP']);
  });
});

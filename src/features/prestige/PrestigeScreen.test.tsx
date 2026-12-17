/** Prestige über die geroutete Lounge: Bestätigen durch Halten, genau ein Schritt zurück. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ScreenRouter } from '@/components/layout/ScreenRouter';
import { GameProvider, useGame } from '@/contexts/GameContext';
import { NavigationProvider, useNavigation } from '@/contexts/NavigationContext';
import { ACHIEVEMENTS } from '@/lib/achievements';
import { advance, flush, useFixedClock, writeSave } from '@/test/helpers';
import { HOLD_MS } from './HoldToConfirm';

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

async function openLounge(state: Record<string, unknown>) {
  writeSave({ unlockedAchievements: ACHIEVEMENTS.map(a => a.id), ...state });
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
}

const holdButton = () => screen.getByRole('button', { name: /Gedrückt halten: Prestige/ });

beforeEach(() => useFixedClock());
afterEach(() => vi.useRealTimers());

describe('Prestige in der Lounge (bereit)', () => {
  it('zeigt Belohnung, Vorher/Nachher und Neues, ohne dass etwas passiert', async () => {
    await openLounge({ totalEarnings: 25_000, prestigePoints: 3 });
    expect(screen.getByText('Bereit für Prestige')).toBeTruthy();
    expect(screen.getByText('+2')).toBeTruthy();
    expect(screen.getByText('×1,75')).toBeTruthy();
    expect(screen.getByText('×2,75')).toBeTruthy();
    expect(game.gameState.prestigeLevel).toBe(0);
  });

  it('geht nach dem Halten genau einen Bildschirm zurück', async () => {
    await openLounge({ totalEarnings: 25_000 });

    const button = holdButton();
    fireEvent.pointerDown(button);
    await advance(HOLD_MS + 100);
    // Weiter halten und loslassen darf nichts doppelt auslösen.
    fireEvent.pointerUp(button);
    await advance(2000);
    await flush();

    expect(game.gameState.prestigeLevel).toBe(1);
    expect(nav.currentScreen).toBe('WORKERS_HQ');
    expect(nav.history.map(entry => entry.screen)).toEqual(['CITY_MAP']);
  });

  it('löst bei einem kurzen Tipp oder zu frühem Loslassen nichts aus und erklärt die Bedienung', async () => {
    await openLounge({ totalEarnings: 25_000 });

    fireEvent.pointerDown(holdButton());
    await advance(HOLD_MS - 300);
    fireEvent.pointerUp(holdButton());
    await advance(2000);

    expect(game.gameState.prestigeLevel).toBe(0);
    expect(nav.currentScreen).toBe('PRESTIGE_LOUNGE');
    expect(screen.getByText(/Zu kurz/)).toBeTruthy();

    // Ein einfacher Klick (Maus-Tipp ohne Halten) ändert ebenfalls nichts.
    fireEvent.click(holdButton(), { detail: 1 });
    await flush();
    expect(game.gameState.prestigeLevel).toBe(0);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('geht per Tastatur: Enter halten bestätigt, kurz drücken nicht', async () => {
    await openLounge({ totalEarnings: 25_000 });

    fireEvent.keyDown(holdButton(), { key: 'Enter' });
    await advance(200);
    fireEvent.keyUp(holdButton(), { key: 'Enter' });
    await advance(2000);
    expect(game.gameState.prestigeLevel).toBe(0);

    const button = holdButton();
    fireEvent.keyDown(button, { key: ' ' });
    // Wiederholte keydown-Ereignisse beim Halten starten keinen zweiten Lauf.
    fireEvent.keyDown(button, { key: ' ', repeat: true });
    await advance(HOLD_MS + 100);
    fireEvent.keyUp(button, { key: ' ' });
    await flush();

    expect(game.gameState.prestigeLevel).toBe(1);
    expect(nav.currentScreen).toBe('WORKERS_HQ');
  });

  it('für Sprachausgaben: Aktivieren ohne Halten öffnet erst eine Bestätigungsfrage', async () => {
    await openLounge({ totalEarnings: 25_000 });

    fireEvent.click(holdButton(), { detail: 0 });
    await advance(100);
    expect(game.gameState.prestigeLevel).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: /Zurücksetzen bestätigen/ }));
    await flush();

    expect(game.gameState.prestigeLevel).toBe(1);
    expect(nav.currentScreen).toBe('WORKERS_HQ');
    expect(nav.history.map(entry => entry.screen)).toEqual(['CITY_MAP']);
  });
});

describe('Prestige in der Lounge (gesperrt)', () => {
  it('zeigt den Weg dorthin statt Nullwerte und lässt sich nicht auslösen', async () => {
    await openLounge({ totalEarnings: 4_000 });

    expect(screen.getByText('Noch gesperrt')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Einnahmen bis zum Prestige' })).toBeTruthy();
    expect(screen.queryByText('+0')).toBeNull();
    expect(screen.queryByText(/×1,00/)).toBeNull();

    const locked = screen.getByRole('button', { name: /Prestige noch gesperrt/ });
    expect(locked.getAttribute('aria-disabled')).toBe('true');
    fireEvent.pointerDown(locked);
    await advance(HOLD_MS + 200);
    fireEvent.click(locked, { detail: 0 });
    await flush();

    expect(game.gameState.prestigeLevel).toBe(0);
    expect(nav.currentScreen).toBe('PRESTIGE_LOUNGE');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

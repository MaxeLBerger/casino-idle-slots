import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_GAME_STATE } from '@/constants/game.constants';
import type { GameState } from '@/types/game.types';
import { MainShopScreen } from './MainShopScreen';

const game = vi.hoisted(() => ({ state: {} as GameState, params: undefined as { shopTab?: string } | undefined }));
vi.mock('@/contexts/GameContext', () => ({
  useGame: () => ({
    gameState: game.state,
    setGameState: (update: (prev: GameState) => GameState) => {
      game.state = update(game.state);
    },
  }),
}));
vi.mock('@/contexts/NavigationContext', () => ({ useNavigation: () => ({ goBack: vi.fn(), params: game.params }) }));

beforeEach(() => {
  game.state = { ...DEFAULT_GAME_STATE, coins: 100, diamonds: 50 };
  game.params = undefined;
});

describe('Shop', () => {
  it('schreibt genau die gezeigte Menge samt Bonus gut', () => {
    render(<MainShopScreen />);
    expect(screen.getByText('55.000')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Silbervorrat kaufen: 45 Diamanten' }));
    expect(game.state.coins).toBe(55_100);
    expect(game.state.diamonds).toBe(5);
  });

  it('sperrt Pakete, für die die Diamanten nicht reichen', () => {
    render(<MainShopScreen />);
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Goldtresor kaufen: 120 Diamanten' });
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(game.state).toMatchObject({ coins: 100, diamonds: 50 });
  });

  it('Echtgeld-Pakete ändern nichts und sagen, dass es noch keine Käufe gibt', () => {
    game.params = { shopTab: 'diamonds' };
    render(<MainShopScreen />);
    fireEvent.click(screen.getByRole('button', { name: /^Große Truhe kaufen/ }));
    expect(screen.getByRole('dialog', { name: 'Bald verfügbar' })).toBeTruthy();
    expect(game.state).toMatchObject({ coins: 100, diamonds: 50 });
  });
});

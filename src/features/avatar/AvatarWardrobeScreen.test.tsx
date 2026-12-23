import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { DEFAULT_GAME_STATE } from '@/constants/game.constants';
import type { GameState } from '@/types/game.types';
import { AvatarWardrobeScreen } from './AvatarWardrobeScreen';

const gameState = { ...DEFAULT_GAME_STATE, avatarId: 'gibt-es-nicht' } as unknown as GameState;

vi.mock('@/contexts/GameContext', () => ({ useGame: () => ({ gameState, setGameState: vi.fn() }) }));
vi.mock('@/contexts/NavigationContext', () => ({ useNavigation: () => ({ goBack: vi.fn() }) }));

it('zeigt bei unbekanntem Avatar im Spielstand den High Roller statt abzustürzen', () => {
  render(<AvatarWardrobeScreen />);
  expect(screen.getByText('Dein Auftritt: Der High Roller')).toBeTruthy();
  expect(screen.getByRole('button', { name: /Der High Roller/ }).getAttribute('aria-pressed')).toBe('true');
});

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_GAME_STATE } from '@/constants/game.constants';
import { StartScreen } from '@/features/start/StartScreen';

const renderStart = (hasCompletedOnboarding: boolean) => {
  const onContinue = vi.fn();
  const onNewGame = vi.fn();
  render(
    <StartScreen
      gameState={{ ...DEFAULT_GAME_STATE, hasCompletedOnboarding }}
      coinsPerSecond={0}
      onContinue={onContinue}
      onNewGame={onNewGame}
    />,
  );
  return { onContinue, onNewGame };
};

describe('StartScreen', () => {
  it('bietet neuen Spielern nur den Start an', () => {
    const { onContinue } = renderStart(false);
    expect(screen.queryByRole('button', { name: 'Neues Spiel' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Spiel starten' }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('löscht den Spielstand erst nach der Bestätigung', () => {
    const { onNewGame } = renderStart(true);
    fireEvent.click(screen.getByRole('button', { name: 'Neues Spiel' }));
    expect(onNewGame).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Löschen' }));
    expect(onNewGame).toHaveBeenCalledTimes(1);
  });
});

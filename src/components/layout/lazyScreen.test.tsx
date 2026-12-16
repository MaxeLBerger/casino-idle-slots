/** Ein fehlender Chunk (neue Version, offline) darf weder die App leeren noch Fortschritt kosten. */
import { fireEvent, render, screen } from '@testing-library/react';
import { ErrorBoundary } from 'react-error-boundary';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lazyScreen } from '@/components/layout/lazyScreen';

const game = vi.hoisted(() => ({ saveGame: vi.fn<() => Promise<boolean>>(), goBack: vi.fn(), offline: vi.fn() }));

vi.mock('@/contexts/GameContext', () => ({ useGame: () => ({ saveGame: game.saveGame }) }));
vi.mock('@/contexts/NavigationContext', () => ({ useNavigation: () => ({ goBack: game.goBack }) }));
vi.mock('sonner', () => ({ toast: { error: game.offline } }));

const missing = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'));
const reload = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  game.saveGame.mockResolvedValue(true);
  vi.stubGlobal('location', { reload });
  // React meldet abgefangene Fehler auf der Konsole.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

describe('lazyScreen', () => {
  it('zeigt den nachgeladenen Screen', async () => {
    const Screen = lazyScreen(() => Promise.resolve(() => <p>Inhalt</p>));
    render(<Screen />);
    expect(await screen.findByText('Inhalt')).toBeTruthy();
  });

  it('meldet einen fehlenden Chunk auf Deutsch, der Rest bleibt stehen', async () => {
    const Screen = lazyScreen(missing);
    render(
      <>
        <p>Kopfleiste</p>
        <Screen />
      </>,
    );
    expect((await screen.findByRole('alert')).textContent).toContain('Dieser Bereich konnte nicht geladen werden');
    expect(screen.getByText('Kopfleiste')).toBeTruthy();
    expect(reload).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(game.goBack).toHaveBeenCalledOnce();
  });

  it('speichert vor dem Neuladen', async () => {
    let finishSave = () => {};
    game.saveGame.mockReturnValue(new Promise((resolve) => (finishSave = () => resolve(true))));
    const Screen = lazyScreen(missing);
    render(<Screen />);

    fireEvent.click(await screen.findByRole('button', { name: 'Neu laden' }));
    expect(game.saveGame).toHaveBeenCalledOnce();
    expect(reload).not.toHaveBeenCalled();
    finishSave();
    await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());
  });

  it('lädt offline nicht neu, weil sonst nur die Fehlerseite des Browsers käme', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const Screen = lazyScreen(missing);
    render(<Screen />);

    fireEvent.click(await screen.findByRole('button', { name: 'Neu laden' }));
    expect(game.offline).toHaveBeenCalledOnce();
    expect(reload).not.toHaveBeenCalled();
  });

  it('reicht Fehler aus dem Screen selbst an die äußere ErrorBoundary weiter', async () => {
    const Screen = lazyScreen(() =>
      Promise.resolve(() => {
        throw new Error('Fehler im Screen');
      }),
    );
    render(
      <ErrorBoundary fallback={<p>äußere Grenze</p>}>
        <Screen />
      </ErrorBoundary>,
    );
    expect(await screen.findByText('äußere Grenze')).toBeTruthy();
  });
});

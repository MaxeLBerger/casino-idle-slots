/** Spiel-Komponenten aus Schritt 22: 44-px-Mindestmaß, Namen für Screenreader, Dialoge statt confirm(). */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Button } from '@/components/ui/button';
import { Chip } from './Chip';
import { CurrencyPill } from './CurrencyPill';
import { GameButton } from './GameButton';
import { GameCard } from './GameCard';
import { ConfirmDialog, GameDialog } from './GameDialog';
import { ScreenHeader, ScreenShell } from './ScreenShell';

const nav = vi.hoisted(() => ({ goBack: vi.fn() }));
vi.mock('@/contexts/NavigationContext', () => ({ useNavigation: () => ({ goBack: nav.goBack }) }));

beforeEach(() => vi.clearAllMocks());

describe('GameButton', () => {
  it('ist ein Knopf vom Typ button mit mindestens 44 px', () => {
    render(<GameButton>Kaufen</GameButton>);
    const button = screen.getByRole('button', { name: 'Kaufen' });
    expect(button.getAttribute('type')).toBe('button');
    expect(button.className).toContain('min-h-11');
    expect(button.className).toContain('min-w-11');
    expect(button.className).toContain('bg-primary');
  });

  it('kennt Gold, Violett und Ghost', () => {
    render(
      <>
        <GameButton variant="violet">Zwei</GameButton>
        <GameButton variant="ghost">Drei</GameButton>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Zwei' }).className).toContain('bg-secondary');
    // Ghost hat nur beim Darüberfahren eine Fläche.
    expect(screen.getByRole('button', { name: 'Drei' }).className).not.toMatch(/(^|\s)bg-/);
  });

  it('gibt die Klassen per asChild an einen Link weiter', () => {
    render(
      <GameButton asChild>
        <a href="#ziel">Weiter</a>
      </GameButton>,
    );
    const link = screen.getByRole('link', { name: 'Weiter' });
    expect(link.className).toContain('min-h-11');
    expect(link.hasAttribute('type')).toBe(false);
  });

  it('die alte Button-Schnittstelle zeichnet über GameButton, auch "sm" hat 44 px', () => {
    render(
      <Button size="sm" variant="secondary">
        Klein
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Klein' });
    expect(button.className).toContain('h-11');
    expect(button.className).toContain('bg-secondary');
  });
});

describe('ScreenHeader', () => {
  it('rendert den Titel als einzige h1 und Zurück ruft goBack', () => {
    render(<ScreenHeader title="Erfolge" subtitle="3 von 10" icon={<svg data-testid="icon" />} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Erfolge');
    expect(screen.getByText('3 von 10')).toBeTruthy();
    // Das Symbol ist Schmuck und steht nicht im Namen der Überschrift.
    expect(screen.getByTestId('icon').closest('[aria-hidden="true"]')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(nav.goBack).toHaveBeenCalledOnce();
  });

  it('nimmt einen eigenen Zurück-Weg und eine Aktion', () => {
    const onBack = vi.fn();
    render(<ScreenHeader title="Shop" onBack={onBack} action={<button type="button">Hilfe</button>} />);
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(onBack).toHaveBeenCalledOnce();
    expect(nav.goBack).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Hilfe' })).toBeTruthy();
  });

  it('kompakter Zurück-Knopf behält seinen Namen und 44 px', () => {
    render(<ScreenHeader title="Classic" compactBack align="center" />);
    const back = screen.getByRole('button', { name: 'Zurück' });
    expect(back.textContent).toBe('');
    expect(back.className).toContain('size-11');
  });

  it('ohne Titel gibt es keine h1 (der Automat trägt sie im Schild)', () => {
    render(<ScreenHeader action={<span>Serie 2</span>} />);
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getByText('Serie 2')).toBeTruthy();
  });

  it('ScreenShell ist der Scroll-Container mit Lesespalte', () => {
    const { container } = render(
      <ScreenShell>
        <p>Inhalt</p>
      </ScreenShell>,
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain('overflow-y-auto');
    expect(root.firstElementChild?.className).toContain('max-w-2xl');
  });
});

describe('CurrencyPill', () => {
  it('als Knopf: Name mit Wert, 44 px Trefferfläche', () => {
    const onClick = vi.fn();
    render(<CurrencyPill currency="coins" value={48750} onClick={onClick} />);
    const button = screen.getByRole('button', { name: '48,8K Coins' });
    expect(button.className).toContain('min-h-11');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('Kopfleiste: voller Wert, Einkommen als Beschreibung statt im Namen', () => {
    render(
      <CurrencyPill
        currency="coins"
        size="hud"
        value={48750}
        suffix="+198/s"
        suffixLabel="198 Coins pro Sekunde"
        onClick={() => {}}
      />,
    );
    // jsdom verliert das Leerzeichen vor dem unsichtbaren " Coins", Browser nicht (e2e/a11y.spec.ts).
    const button = screen.getByRole('button', { name: /^48\.750 ?Coins$/, description: '198 Coins pro Sekunde' });
    expect(button.textContent).toContain('+198/s');
  });

  it('ohne Klick: kein Knopf, die Währung steht für Screenreader im Text', () => {
    const { container } = render(<CurrencyPill currency="diamonds" value={140} size="lg" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.textContent).toBe('140 Diamanten');
    expect((container.firstElementChild as HTMLElement).className).toContain('whitespace-nowrap');
  });
});

describe('Chip', () => {
  it('meldet die Auswahl über aria-pressed', () => {
    render(
      <>
        <Chip selected>10</Chip>
        <Chip selected={false}>25</Chip>
        <Chip>Neues Spiel</Chip>
      </>,
    );
    expect(screen.getByRole('button', { name: '10' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: '25' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByRole('button', { name: 'Neues Spiel' }).hasAttribute('aria-pressed')).toBe(false);
  });

  it('Gefahr-Ton', () => {
    render(<Chip tone="danger">Löschen</Chip>);
    expect(screen.getByRole('button', { name: 'Löschen' }).className).toContain('chip-danger');
  });
});

describe('GameCard', () => {
  it('erzwingt weder Spalte noch Abstand zwischen den Kindern', () => {
    const { container } = render(<GameCard className="p-6">x</GameCard>);
    const card = container.firstElementChild as HTMLElement;
    expect(card.className).not.toContain('flex-col');
    expect(card.className).not.toContain('gap-6');
    expect(card.className).toContain('p-6');
    expect(card.className).not.toContain('p-4');
  });
});

describe('GameDialog', () => {
  it('ist ein Dialog mit Titel als Namen; Schließen hat 44 px', () => {
    render(
      <GameDialog open onOpenChange={() => {}} title="Bald verfügbar" description="Demo">
        <p>Inhalt</p>
      </GameDialog>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Bald verfügbar' });
    expect(dialog.textContent).toContain('Demo');
    expect(screen.getByRole('button', { name: 'Schließen' }).className).toContain('size-11');
  });

  it('ohne Beschreibung kein aria-describedby', () => {
    render(<GameDialog open onOpenChange={() => {}} title="Nur Titel" />);
    expect(screen.getByRole('dialog').hasAttribute('aria-describedby')).toBe(false);
  });
});

describe('ConfirmDialog', () => {
  const setup = () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Fortschritt zurücksetzen?"
        description="Das lässt sich nicht rückgängig machen."
        confirmLabel="Zurücksetzen"
        tone="danger"
        onConfirm={onConfirm}
      />,
    );
    return { onConfirm, onOpenChange };
  };

  it('Abbrechen bekommt den Fokus und führt nichts aus', () => {
    const { onConfirm, onOpenChange } = setup();
    const cancel = screen.getByRole('button', { name: 'Abbrechen' });
    expect(document.activeElement).toBe(cancel);
    fireEvent.click(cancel);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('Bestätigen schließt und führt aus', () => {
    const { onConfirm, onOpenChange } = setup();
    const confirm = screen.getByRole('button', { name: 'Zurücksetzen' });
    expect(confirm.className).toContain('bg-destructive');
    fireEvent.click(confirm);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});

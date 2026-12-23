import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants';
import { formatAmount, getAssetPath } from '@/lib/utils';
import type { WinTier } from '@/types';

type SceneTier = Exclude<WinTier, 'small'>;

interface SpinResultOverlayProps {
  winAmount: number;
  winTier?: WinTier | null;
  multiplier?: number;
}

const SCENES: Record<SceneTier, { label: string; coins: number }> = {
  big: { label: 'Großer Gewinn', coins: 16 },
  mega: { label: 'Riesengewinn', coins: 24 },
  jackpot: { label: 'Jackpot', coins: 34 },
  ultra: { label: 'Ultra-Jackpot', coins: 44 },
};

/** So lange zählt der Betrag hoch und so lange bleibt die Szene stehen. */
const COUNT_MS = 1300;
const SCENE_MS = 4000;

function useCountUp(value: number, instant: boolean): number {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (instant) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / COUNT_MS, 1);
      setShown(Math.round(value * (1 - Math.pow(1 - progress, 4))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, instant]);
  return instant ? value : shown;
}

/**
 * Gewinnszene über dem ganzen Bildschirm: Titel, hochzählender Betrag, Münzregen. Kleine Gewinne
 * stehen nur in der Zeile unter den Walzen. Der Aufrufer gibt je Spin einen eigenen `key`; beim
 * nächsten Spin verschwindet die Szene mit ihm.
 */
export function SpinResultOverlay({ winAmount, winTier, multiplier }: SpinResultOverlayProps) {
  const [open, setOpen] = useState(true);
  if (!open || winAmount <= 0 || !winTier || winTier === 'small') return null;
  return <WinScene tier={winTier} amount={winAmount} multiplier={multiplier} onClose={() => setOpen(false)} />;
}

interface WinSceneProps {
  tier: SceneTier;
  amount: number;
  multiplier?: number;
  onClose: () => void;
}

function WinScene({ tier, amount, multiplier, onClose }: WinSceneProps) {
  const reduce = useReducedMotion() ?? false;
  const shown = useCountUp(amount, reduce);
  const scene = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  // Fokus in die Szene und danach zurück, damit Escape und Enter sie schließen.
  useEffect(() => {
    const dialog = scene.current;
    const previous = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => close.current(), SCENE_MS);
    // Einem offenen Dialog (Level, Gewinnplan) nimmt der Gewinn den Fokus nicht weg.
    const takesFocus = dialog !== null && !previous?.closest('[role="dialog"]');
    if (takesFocus) dialog.focus({ preventScroll: true });
    return () => {
      clearTimeout(timer);
      if (!takesFocus) return;
      const current = document.activeElement;
      if (current === document.body || dialog.contains(current)) previous?.focus({ preventScroll: true });
    };
  }, []);

  const { label, coins } = SCENES[tier];
  return (
    <div
      ref={scene}
      role="dialog"
      aria-label={`${label}: ${formatAmount(amount)} Coins`}
      tabIndex={-1}
      onClick={onClose}
      onKeyDown={(event) => {
        if (!['Escape', 'Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        if (!event.repeat) onClose();
      }}
      className="win-scene focus-inset"
      data-tier={tier}
    >
      {!reduce && (
        <div aria-hidden>
          {Array.from({ length: coins }, (_, i) => (
            <img
              key={i}
              src={getAssetPath(CURRENCY_ICON_ASSETS.coins)}
              alt=""
              className="win-coin"
              style={{
                left: `${(i * 37) % 97}%`,
                width: 22 + (i % 4) * 8,
                animationDelay: `${-((i * 0.31) % 1.9)}s`,
                animationDuration: `${1.6 + (i % 5) * 0.14}s`,
              }}
            />
          ))}
        </div>
      )}
      <div className="win-rays" aria-hidden />
      <h2 className="win-title">{label}</h2>
      <p className="win-amount">{formatAmount(shown)}</p>
      {multiplier !== undefined && multiplier > 1 && (
        <p className="win-factor">{multiplier.toLocaleString('de-DE', { maximumFractionDigits: 2 })}× Einsatz</p>
      )}
    </div>
  );
}

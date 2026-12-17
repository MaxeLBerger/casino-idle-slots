import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

import { cn, formatNumber } from '@/lib/utils';

/** Dauer, in der die Gewinnzahl hochzählt. */
const COUNT_UP_MS = 600;

function CountUp({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);

  useEffect(() => {
    if (reduce) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / COUNT_UP_MS, 1);
      setShown(Math.round(value * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduce]);

  return <>{formatNumber(reduce ? value : shown)}</>;
}

interface WinStripProps {
  /** Ausgezahlter Gewinn des letzten Spins, 0 ohne Gewinn. */
  win: number;
  /** "3 Glocken · 6,5× Einsatz" */
  detail: string;
  /** Text ohne Gewinn: Hinweis, "Die Walzen drehen …", "Kein Gewinn". */
  message: string;
}

/** Ergebniszeile unter den Walzen: kleine Gewinne stehen hier statt in einem Overlay. */
export function WinStrip({ win, detail, message }: WinStripProps) {
  const live = win > 0 ? `Gewinn: +${formatNumber(win)} (${detail})` : message;
  return (
    <div className={cn('win-meter', win > 0 && 'win-meter-hit')}>
      <p aria-live="polite" className="sr-only">
        {live}
      </p>
      {win > 0 ? (
        <p aria-hidden className="flex min-w-0 flex-wrap items-baseline justify-center gap-x-3">
          <span className="orbitron text-2xl font-black text-gold-300 drop-shadow-glow-gold-md">
            +<CountUp value={win} />
          </span>
          <span className="text-sm font-semibold text-diamond-300">{detail}</span>
        </p>
      ) : (
        <p aria-hidden className="text-sm font-semibold text-snow/70">
          {message}
        </p>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

import { cn, formatAmount } from '@/lib/utils';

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

  return <>{formatAmount(reduce ? value : shown)}</>;
}

interface WinStripProps {
  /** Ausgezahlter Gewinn des letzten Spins, 0 ohne Gewinn. */
  win: number;
  /** "3 Glocken · 6,5× Einsatz" */
  detail: string;
  /** Text ohne Gewinn: Hinweis, "Walzen laufen", "Kein Gewinn". */
  message: string;
}

/** Ergebniszeile unter den Walzen: kleine Gewinne stehen hier statt in einem Overlay. */
export function WinStrip({ win, detail, message }: WinStripProps) {
  const live = win > 0 ? `Gewinn: +${formatAmount(win)} (${detail})` : message;
  return (
    <div className={cn('win-meter', win > 0 && 'win-meter-hit')}>
      <p aria-live="polite" className="sr-only">
        {live}
      </p>
      {win > 0 ? (
        <p aria-hidden className="flex min-w-0 items-baseline justify-center gap-x-2.5 whitespace-nowrap">
          <span className="font-display text-[26px] leading-none font-bold">
            +<CountUp value={win} />
          </span>
          <span className="text-sm font-semibold text-[#ffe9bd]">{detail}</span>
        </p>
      ) : (
        <p aria-hidden className="font-display text-xl leading-none font-bold">
          {message}
        </p>
      )}
    </div>
  );
}

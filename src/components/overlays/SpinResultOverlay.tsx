import React, { useEffect, useRef, useState } from 'react';
import { m, AnimatePresence } from 'framer-motion';

import { AssetImage } from '@/components/ui/asset-image';
import { Confetti } from '@/components/Confetti';
import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants';
import { formatNumber } from '@/lib/utils';
import type { WinTier } from '@/types';

interface SpinResultOverlayProps {
  winAmount: number;
  winTier?: WinTier | null;
  multiplier?: number;
  onComplete?: () => void;
}

const TIER_COPY: Record<Exclude<WinTier, 'small'>, { label: string; color: string; confetti: 'high' | 'mega' | 'jackpot' | 'ultra' }> = {
  big: { label: 'GROSSER GEWINN', color: 'text-amber-300', confetti: 'high' },
  mega: { label: 'RIESENGEWINN', color: 'text-cyan-300', confetti: 'mega' },
  jackpot: { label: 'JACKPOT', color: 'text-emerald-200', confetti: 'jackpot' },
  ultra: { label: 'ULTRA-JACKPOT', color: 'text-fuchsia-300', confetti: 'ultra' },
};

function CountUp({ value, duration = 2.5 }: { value: number, duration?: number }) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const start = 0;
    const end = value;
    const startTime = performance.now();

    const update = (currentTime: number) => {
      const elapsed = (currentTime - startTime) / 1000;
      const progress = Math.min(elapsed / duration, 1);
      
      // Ease out quart
      const ease = 1 - Math.pow(1 - progress, 4);
      
      setDisplayValue(Math.floor(start + (end - start) * ease));

      if (progress < 1) {
        requestAnimationFrame(update);
      }
    };

    requestAnimationFrame(update);
  }, [value, duration]);

  return <>{formatNumber(displayValue)}</>;
}

export const SpinResultOverlay: React.FC<SpinResultOverlayProps> = ({ winAmount, winTier, multiplier, onComplete }) => {
  const [show, setShow] = useState(false);
  const [activeTier, setActiveTier] = useState<Exclude<WinTier, 'small'> | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Fokus ins Overlay und danach zurück, damit Escape und Enter es schließen.
  useEffect(() => {
    if (!show) return;
    const dialog = dialogRef.current;
    const previous = document.activeElement as HTMLElement | null;
    // Einem offenen Dialog (Level, Tab-Hinweis) nimmt der Gewinn den Fokus nicht weg.
    if (!dialog || previous?.closest('[role="dialog"]')) return;
    dialog.focus({ preventScroll: true });
    return () => {
      const current = document.activeElement;
      if (current === document.body || dialog.contains(current)) previous?.focus({ preventScroll: true });
    };
  }, [show]);

  useEffect(() => {
    if (winAmount > 0 && winTier && winTier !== 'small') {
      const tier = winTier === 'mega' || winTier === 'jackpot' || winTier === 'ultra' ? winTier : 'big';
      
      // Defer state updates to avoid synchronous render warnings
      const startTimer = setTimeout(() => {
        setActiveTier(tier);
        setShow(true);
      }, 0);

      const timer = setTimeout(() => {
        setShow(false);
        setActiveTier(null);
        onComplete?.();
      }, 4000); // Extended duration for count up
      
      return () => {
        clearTimeout(startTimer);
        clearTimeout(timer);
      }
    }
  }, [winAmount, winTier, onComplete]);

  if (!activeTier) {
    return null;
  }

  const tierMeta = TIER_COPY[activeTier];

  return (
    <AnimatePresence>
      {show && (
        <m.div
          initial={{ opacity: 0, scale: 0.75 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.1 }}
          onClick={() => setShow(false)}
          ref={dialogRef}
          role="dialog"
          aria-label={`${tierMeta.label}: ${formatNumber(winAmount)} Coins`}
          tabIndex={-1}
          onKeyDown={(event) => {
            if (!['Escape', 'Enter', ' '].includes(event.key)) return;
            event.preventDefault();
            if (!event.repeat) setShow(false);
          }}
          className="focus-inset absolute inset-0 z-50 flex cursor-pointer items-center justify-center rounded-[25px] bg-black/80 backdrop-blur-sm"
        >
          <Confetti active={true} intensity={tierMeta.confetti} />
          
          <div className="flex flex-col items-center gap-4 p-8 rounded-3xl border-2 border-white/20 bg-gradient-to-b from-[#1a1a2e] to-[#0f0f1a] shadow-[0_0_50px_rgba(0,0,0,0.8)] relative overflow-hidden">
            {/* Shine effect */}
            <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-transparent pointer-events-none" />
            
            <m.h2 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className={`text-center text-2xl sm:text-4xl font-black tracking-wider ${tierMeta.color} drop-shadow-[0_0_15px_rgba(255,255,255,0.5)] orbitron`}
            >
              {tierMeta.label}
            </m.h2>
            
            <m.div 
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.4, type: "spring" }}
              className="text-3xl sm:text-5xl font-bold text-white drop-shadow-md flex items-center"
            >
              <AssetImage src={CURRENCY_ICON_ASSETS.coins} alt="Coins" className="w-10 h-10 sm:w-14 sm:h-14 mr-2" />
              <CountUp value={winAmount} />
            </m.div>

            {multiplier && multiplier > 1 && (
              <m.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8 }}
                className="text-xl text-cyan-300 font-mono"
              >
                {multiplier}× Einsatz
              </m.div>
            )}
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
};


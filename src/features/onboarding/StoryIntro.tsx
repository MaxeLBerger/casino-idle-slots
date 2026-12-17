import { m, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useState, useEffect, useCallback } from 'react';

import { getAssetPath } from '@/lib/utils';

interface StoryIntroProps {
  onComplete: () => void;
}

interface Scene {
  id: number;
  heading: string;
  body: string;
}

const SCENES: [Scene, ...Scene[]] = [
  {
    id: 1,
    heading: 'Die Stadt schläft nie …',
    body: 'Neonlicht schneidet durch die Nacht. Irgendwo hinter der Skyline werden Vermögen gemacht und verloren, zwischen zwei Herzschlägen.',
  },
  {
    id: 2,
    heading: 'Ein Schlüssel für dich',
    body: 'Unter deiner Tür liegt ein goldener Umschlag: die Classic Lounge gehört ab heute dir. Ein Automat, 200 Coins und ein leeres Viertel.',
  },
  {
    id: 3,
    heading: 'Dein Imperium beginnt jetzt.',
    body: 'Dreh die Walzen, stell Personal ein und eröffne Haus um Haus. Die Fahne oben auf der Karte zeigt dir immer das nächste Ziel.',
  },
];

const TYPEWRITER_SPEED = 25; // ms per character
const SCENE_HOLD_DURATION = 1200; // ms to hold after typing finishes
const FADE_DURATION = 0.6; // seconds for fade transitions

// --- Variants -----------------------------------------------------------

const sceneVariants = {
  enter: { opacity: 0, y: 20 },
  center: { opacity: 1, y: 0, transition: { duration: FADE_DURATION, ease: 'easeOut' as const } },
  exit: { opacity: 0, y: -20, transition: { duration: FADE_DURATION, ease: 'easeIn' as const } },
};

const ctaVariants = {
  hidden: { opacity: 0, scale: 0.9 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { delay: 0.3, duration: 0.5, ease: 'easeOut' as const },
  },
};

// --- TypeWriter Hook -----------------------------------------------------

function useTypewriter(text: string, speed: number, active: boolean) {
  const instant = useReducedMotion() ?? false;
  const [displayed, setDisplayed] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!active) {
      setDisplayed('');
      setDone(false);
      return;
    }

    setDisplayed('');
    setDone(false);

    // Reduzierte Bewegung: Text sofort, die Lesezeit bis zur nächsten Szene bleibt gleich.
    if (instant) {
      setDisplayed(text);
      const timer = setTimeout(() => setDone(true), text.length * speed);
      return () => clearTimeout(timer);
    }

    let index = 0;

    const interval = setInterval(() => {
      index++;
      setDisplayed(text.slice(0, index));
      if (index >= text.length) {
        clearInterval(interval);
        setDone(true);
      }
    }, speed);

    return () => clearInterval(interval);
  }, [text, speed, active, instant]);

  return { displayed, done };
}

// --- Component -----------------------------------------------------------

export default function StoryIntro({ onComplete }: StoryIntroProps) {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [headingActive, setHeadingActive] = useState(true);
  const [bodyActive, setBodyActive] = useState(false);
  const [stars] = useState(() =>
    Array.from({ length: 40 }, () => ({
      width: `${1 + Math.random() * 2}px`,
      height: `${1 + Math.random() * 2}px`,
      top: `${Math.random() * 100}%`,
      left: `${Math.random() * 100}%`,
      animation: `story-star-float ${4 + Math.random() * 6}s ease-in-out ${Math.random() * 5}s infinite alternate`,
    })),
  );

  const scene = SCENES[sceneIndex] ?? SCENES[0];
  const isLastScene = sceneIndex === SCENES.length - 1;

  const heading = useTypewriter(scene.heading, TYPEWRITER_SPEED, headingActive);
  const body = useTypewriter(scene.body, TYPEWRITER_SPEED, bodyActive);

  // Start body typing once heading finishes
  useEffect(() => {
    if (heading.done) {
      setBodyActive(true);
    }
  }, [heading.done]);

  // Auto-advance to next scene after body finishes (except last)
  useEffect(() => {
    if (!body.done || isLastScene) return;

    const timer = setTimeout(() => {
      advanceScene();
    }, SCENE_HOLD_DURATION);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body.done, isLastScene]);

  const advanceScene = useCallback(() => {
    if (sceneIndex >= SCENES.length - 1) return;
    setHeadingActive(false);
    setBodyActive(false);

    // Small delay so exit animation plays before entering new scene
    setTimeout(() => {
      setSceneIndex((i) => i + 1);
      setHeadingActive(true);
    }, FADE_DURATION * 1000 + 100);
  }, [sceneIndex]);

  return (
    <main className="fixed inset-0 z-9999 overflow-hidden bg-[#02010d]">
      {/* Background image layer */}
      <div
        className="absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage: `url(${getAssetPath('/assets/buildings/map_background.webp')})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />

      {/* Vignette overlay */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 30%, rgba(2,1,13,0.85) 70%, rgba(2,1,13,1) 100%)',
        }}
      />

      {/* Floating particle stars */}
      <div className="story-stars absolute inset-0 overflow-hidden" aria-hidden>
        {stars.map((style, i) => (
          <span key={i} className="absolute rounded-full bg-amber-400/60" style={style} />
        ))}
      </div>

      {/* Ambient gold glow */}
      <div className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-amber-500/4 blur-[120px]" />

      {/* Skip button */}
      <button
        onClick={onComplete}
        className="absolute top-5 right-5 z-50 text-xs tracking-widest uppercase text-slate-500 hover:text-slate-300 transition-colors duration-300 px-3 py-2"
      >
        Überspringen ›
      </button>

      {/* Scene content */}
      <div className="relative z-10 flex items-center justify-center h-full px-6">
        <AnimatePresence mode="wait">
          <m.div
            key={scene.id}
            variants={sceneVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="max-w-xl text-center"
          >
            {/* Decorative divider top */}
            <m.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="mx-auto mb-8 h-px w-24 origin-center bg-linear-to-r from-transparent via-amber-500/60 to-transparent"
            />

            {/* Heading */}
            <h1 className="font-[Orbitron] text-2xl md:text-3xl font-bold text-amber-400 tracking-wide min-h-10 mb-4">
              {heading.displayed}
              {heading.displayed !== scene.heading && (
                <span className="inline-block w-0.5 h-[1em] ml-0.5 align-middle bg-amber-400 animate-pulse" />
              )}
            </h1>

            {/* Body */}
            <p className="text-base md:text-lg leading-relaxed text-slate-300/90 min-h-16">
              {body.displayed}
              {headingActive && bodyActive && body.displayed !== scene.body && (
                <span className="inline-block w-0.5 h-[1em] ml-0.5 align-middle bg-slate-400 animate-pulse" />
              )}
            </p>

            {/* Decorative divider bottom */}
            <m.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="mx-auto mt-8 h-px w-24 origin-center bg-linear-to-r from-transparent via-amber-500/60 to-transparent"
            />

            {/* CTA on final scene */}
            {isLastScene && body.done && (
              <m.div
                variants={ctaVariants}
                initial="hidden"
                animate="visible"
                className="mt-10"
              >
                <button
                  onClick={onComplete}
                  className="group relative inline-flex items-center gap-2 font-[Orbitron] text-sm md:text-base font-semibold uppercase tracking-[0.2em] text-[#02010d] bg-linear-to-r from-amber-400 to-yellow-500 px-8 py-4 rounded-lg shadow-lg shadow-amber-500/20 hover:shadow-amber-500/40 hover:scale-105 active:scale-95 transition-all duration-300"
                >
                  <span>Los geht’s</span>
                  <svg
                    className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.5}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>

                  {/* Pulse ring */}
                  <span className="absolute inset-0 rounded-lg animate-ping bg-amber-400/20 pointer-events-none" />
                </button>
              </m.div>
            )}

            {/* Scene progress dots */}
            <div className="flex items-center justify-center gap-2 mt-10">
              {SCENES.map((_, i) => (
                <span
                  key={i}
                  className={`block rounded-full transition-all duration-500 ${
                    i === sceneIndex
                      ? 'w-6 h-1.5 bg-amber-400'
                      : i < sceneIndex
                        ? 'w-1.5 h-1.5 bg-amber-400/50'
                        : 'w-1.5 h-1.5 bg-slate-600'
                  }`}
                />
              ))}
            </div>
          </m.div>
        </AnimatePresence>
      </div>

      {/* Inline keyframes for particle stars */}
      <style>{`
        @keyframes story-star-float {
          0% { opacity: 0.2; transform: translateY(0) scale(1); }
          100% { opacity: 0.8; transform: translateY(-20px) scale(1.5); }
        }
      `}</style>
    </main>
  );
}

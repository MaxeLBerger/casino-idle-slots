import { motion, AnimatePresence } from 'framer-motion';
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

const SCENES: Scene[] = [
  {
    id: 1,
    heading: 'The city never sleeps…',
    body: 'Neon lights carve through the velvet dark. Somewhere beyond the skyline, fortunes are made and lost between heartbeats. Tonight the streets hum with possibility.',
  },
  {
    id: 2,
    heading: 'They say fortune favors the bold…',
    body: 'Legends whisper of players who turned a single coin into empires — dynasties built on nerve, timing, and the turn of a reel.',
  },
  {
    id: 3,
    heading: 'A key arrives…',
    body: 'A gilded envelope slides under your door. Inside: a platinum invitation to the most exclusive establishment in the city. The Midnight Lounge.',
  },
  {
    id: 4,
    heading: 'Welcome to the Midnight Lounge.',
    body: 'Crystal chandeliers scatter light across obsidian floors. The air is thick with ambition. Every machine hums with promise. This is where empires are born.',
  },
  {
    id: 5,
    heading: 'Your empire begins now.',
    body: 'The reels await. The city is watching. Show them what a true high-roller looks like.',
  },
];

const TYPEWRITER_SPEED = 40; // ms per character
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
  }, [text, speed, active]);

  return { displayed, done };
}

// --- Component -----------------------------------------------------------

export default function StoryIntro({ onComplete }: StoryIntroProps) {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [headingActive, setHeadingActive] = useState(true);
  const [bodyActive, setBodyActive] = useState(false);

  const scene = SCENES[sceneIndex];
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
    <div className="fixed inset-0 z-9999 overflow-hidden bg-[#02010d]">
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
      <div className="absolute inset-0 overflow-hidden" aria-hidden>
        {Array.from({ length: 40 }).map((_, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-amber-400/60"
            style={{
              width: `${1 + Math.random() * 2}px`,
              height: `${1 + Math.random() * 2}px`,
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
              animation: `story-star-float ${4 + Math.random() * 6}s ease-in-out ${Math.random() * 5}s infinite alternate`,
            }}
          />
        ))}
      </div>

      {/* Ambient gold glow */}
      <div className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-amber-500/4 blur-[120px]" />

      {/* Skip button */}
      <button
        onClick={onComplete}
        className="absolute top-5 right-5 z-50 text-xs tracking-widest uppercase text-slate-500 hover:text-slate-300 transition-colors duration-300 px-3 py-2"
      >
        Skip ›
      </button>

      {/* Scene content */}
      <div className="relative z-10 flex items-center justify-center h-full px-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={scene.id}
            variants={sceneVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="max-w-xl text-center"
          >
            {/* Decorative divider top */}
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="mx-auto mb-8 h-px w-24 origin-center bg-linear-to-r from-transparent via-amber-500/60 to-transparent"
            />

            {/* Heading */}
            <h2 className="font-[Orbitron] text-2xl md:text-3xl font-bold text-amber-400 tracking-wide min-h-10 mb-4">
              {heading.displayed}
              {!heading.done && (
                <span className="inline-block w-0.5 h-[1em] ml-0.5 align-middle bg-amber-400 animate-pulse" />
              )}
            </h2>

            {/* Body */}
            <p className="text-base md:text-lg leading-relaxed text-slate-300/90 min-h-16">
              {body.displayed}
              {headingActive && bodyActive && !body.done && (
                <span className="inline-block w-0.5 h-[1em] ml-0.5 align-middle bg-slate-400 animate-pulse" />
              )}
            </p>

            {/* Decorative divider bottom */}
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="mx-auto mt-8 h-px w-24 origin-center bg-linear-to-r from-transparent via-amber-500/60 to-transparent"
            />

            {/* CTA on final scene */}
            {isLastScene && body.done && (
              <motion.div
                variants={ctaVariants}
                initial="hidden"
                animate="visible"
                className="mt-10"
              >
                <button
                  onClick={onComplete}
                  className="group relative inline-flex items-center gap-2 font-[Orbitron] text-sm md:text-base font-semibold uppercase tracking-[0.2em] text-[#02010d] bg-linear-to-r from-amber-400 to-yellow-500 px-8 py-4 rounded-lg shadow-lg shadow-amber-500/20 hover:shadow-amber-500/40 hover:scale-105 active:scale-95 transition-all duration-300"
                >
                  <span>Begin Your Journey</span>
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
              </motion.div>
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
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Inline keyframes for particle stars */}
      <style>{`
        @keyframes story-star-float {
          0% { opacity: 0.2; transform: translateY(0) scale(1); }
          100% { opacity: 0.8; transform: translateY(-20px) scale(1.5); }
        }
      `}</style>
    </div>
  );
}

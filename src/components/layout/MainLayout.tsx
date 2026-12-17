import React, { ReactNode, useRef } from 'react';
import { useNavigation } from '@/contexts/NavigationContext';
import { useScreenFocus } from './useScreenFocus';
import { TopBar } from './TopBar';
import { BottomNav } from './BottomNav';
import { cn } from '@/lib/utils';

interface MainLayoutProps {
  children: ReactNode;
  className?: string;
}

export const MainLayout: React.FC<MainLayoutProps> = ({ children, className }) => {
  const { currentScreen } = useNavigation();
  const mainRef = useRef<HTMLElement>(null);
  useScreenFocus(mainRef, currentScreen);
  // Der Automat hat sein Bedienpult unten und das Guthaben im eigenen Kopf (Mockup A, Schritt 23):
  // dort eine einzeilige Kopfleiste und keine Leiste unten.
  const slot = currentScreen === 'SLOT_MACHINE';

  return (
    <div className='relative w-full h-screen overflow-hidden bg-ink-950 text-snow font-sans select-none'>
      {/* Global Background */}
      <div className='absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-ink-900 via-surface-black to-void z-0' />
      
      {/* Ambient Glow */}
      <div className='absolute top-0 left-1/2 -translate-x-1/2 w-full h-1/2 bg-prestige-900/20 blur-[100px] rounded-full pointer-events-none z-0' />

      {/* Content Container */}
      <div className={cn('relative z-10 w-full h-full flex flex-col', className)}>
        <TopBar compact={slot} />

        {/*
          Kopfleiste und Leiste unten stehen im Fluss, `<main>` bekommt den Rest. Kein
          `overflow-hidden` hier: die Screens bringen ihren eigenen Scroll-Container mit.
        */}
        <main ref={mainRef} className='flex-1 relative min-h-0'>
          {children}
        </main>

        {!slot && <BottomNav />}
      </div>
    </div>
  );
};

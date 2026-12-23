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
  // Der Automat hat sein Bedienpult unten, deshalb fehlt dort die Leiste unten.
  const slot = currentScreen === 'SLOT_MACHINE';

  return (
    <div className='relative w-full h-dvh overflow-hidden bg-background text-snow font-sans select-none'>
      {/* Content Container */}
      <div className={cn('relative z-10 w-full h-full flex flex-col', className)}>
        <TopBar />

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

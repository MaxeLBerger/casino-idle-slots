import React, { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import { GameScreen, NavigationContextType, NavigationEntry, NavigationParams } from '../types/navigation.types';

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export const NavigationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentScreen, setCurrentScreen] = useState<GameScreen>('LOADING');
  const [history, setHistory] = useState<NavigationEntry[]>([]);
  const [params, setParams] = useState<NavigationParams | undefined>(undefined);

  const navigateTo = useCallback((screen: GameScreen, newParams?: NavigationParams) => {
    if (screen === currentScreen) {
      setParams(newParams);
      return;
    }

    // 'LOADING' ist kein echtes Ziel — landete es im Verlauf, konnte "Zurück"
    // im Ladescreen enden, aus dem es keinen Weg zurück gibt.
    if (currentScreen !== 'LOADING') {
      setHistory((prev) => [...prev, { screen: currentScreen, params }]);
    }
    setCurrentScreen(screen);
    setParams(newParams);
  }, [currentScreen, params]);

  const goBack = useCallback(() => {
    // Bewusst ohne Seiteneffekte im State-Updater: unter StrictMode werden
    // Updater doppelt ausgeführt, was hier zu doppelter Navigation führte.
    const previousEntry = history[history.length - 1];

    if (!previousEntry) {
      if (currentScreen !== 'CITY_MAP') {
        setCurrentScreen('CITY_MAP');
        setParams(undefined);
      }
      return;
    }

    setHistory((prev) => prev.slice(0, -1));
    setCurrentScreen(previousEntry.screen);
    setParams(previousEntry.params);
  }, [currentScreen, history]);

  return (
    <NavigationContext.Provider value={{ currentScreen, history, params, navigateTo, goBack }}>
      {children}
    </NavigationContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useNavigation = () => {
  const context = useContext(NavigationContext);
  if (context === undefined) {
    throw new Error('useNavigation must be used within a NavigationProvider');
  }
  return context;
};

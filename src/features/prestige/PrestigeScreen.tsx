import React from 'react';
import { useNavigation } from '@/contexts/NavigationContext';
import { useGame } from '@/contexts/GameContext';
import { PrestigeDialog } from '@/components/PrestigeDialog';

/**
 * Vollbild-Variante der VIP Lounge.
 *
 * Geroutet wird aktuell der Wrapper in ScreenRouter; beide benutzen dieselbe
 * Prestige-Logik aus GameContext.handlePrestige. Eine zweite Implementierung
 * (früher direkt im ScreenRouter, mit pauschal +1 Prestigepunkt und ohne
 * Voraussetzung) gibt es nicht mehr.
 */
export const PrestigeScreen: React.FC = () => {
  const { goBack } = useNavigation();
  const { gameState, handlePrestige, canPrestige } = useGame();

  const onConfirm = () => {
    if (handlePrestige()) goBack();
  };

  return (
    <div className='w-full h-full flex flex-col bg-[#050317]'>
      {/* Header */}
      <div className='flex items-center justify-between p-4 bg-black/40 border-b border-white/10'>
        <button onClick={goBack} className='min-h-11 min-w-11 px-4 py-2.5 bg-white/10 rounded-full text-white hover:bg-white/20'>
          Zurück
        </button>
        <h1 className='text-xl font-bold text-purple-400 tracking-widest uppercase'>VIP Lounge</h1>
        <div className='w-16' /> {/* Spacer */}
      </div>

      {/* Content */}
      <div className='flex-1 overflow-y-auto p-4 flex items-center justify-center'>
        <div className='max-w-2xl w-full'>
          <PrestigeDialog
            open={true}
            onOpenChange={goBack}
            currentCoins={gameState.coins}
            // Die Prestige-Belohnung bemisst sich am aktuellen Lauf, nicht an
            // den Lifetime-Einnahmen — sonst wäre sie nach dem ersten Prestige
            // dauerhaft maximal.
            totalEarnings={gameState.totalEarnings}
            currentPrestigePoints={gameState.prestigePoints}
            level={gameState.level}
            canPrestige={canPrestige}
            onConfirm={onConfirm}
          />
        </div>
      </div>
    </div>
  );
};

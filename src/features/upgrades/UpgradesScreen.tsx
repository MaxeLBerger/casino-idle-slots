import React from 'react';
import { useGame } from '@/contexts/GameContext';
import { UpgradesPanel } from './UpgradesPanel';
import { BackButton } from '@/components/ui/BackButton';
import { formatNumber } from '@/lib/utils';

/**
 * Vollbild-Variante des Upgrade-Labs.
 * Kostenkurve und Effekte liegen zentral in lib/upgrades — hier gibt es keine
 * eigenen Preise mehr (früher: 100 Coins pauschal für einen Level, der
 * nirgends ausgelesen wurde).
 */
export const UpgradesScreen: React.FC = () => {
  const { gameState, buyUpgrade } = useGame();

  return (
    <div className='w-full h-full flex flex-col bg-[#050317]'>
      {/* Header */}
      <div className='flex items-center justify-between p-4 bg-black/40 border-b border-white/10'>
        <BackButton />
        <h1 className='text-xl font-bold text-white tracking-widest uppercase'>Upgrades Lab</h1>
        <span className='text-sm font-bold text-yellow-400'>{formatNumber(gameState.coins)}</span>
      </div>

      {/* Content */}
      <div className='flex-1 overflow-y-auto p-4 pb-24'>
        <div className='max-w-2xl mx-auto'>
          <div className='mb-6 text-center'>
            <p className='text-slate-400 text-sm'>Enhance your casino's performance with cutting-edge technology.</p>
          </div>
          <UpgradesPanel gameState={gameState} onUpgrade={buyUpgrade} />
        </div>
      </div>
    </div>
  );
};

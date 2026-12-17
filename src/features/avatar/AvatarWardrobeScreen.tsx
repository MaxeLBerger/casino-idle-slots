import React from 'react';
import { m } from 'framer-motion';
import { Check, CoatHanger } from '@phosphor-icons/react';

import { useGame } from '@/contexts/GameContext';
import { AVATAR_ASSETS } from '@/constants/avatar.constants';
import { GameCard } from '@/components/game/GameCard';
import { ScreenHeader, ScreenShell } from '@/components/game/ScreenShell';
import { AssetImage } from '@/components/ui/asset-image';
import type { AvatarId } from '@/types';

const AVATAR_NAMES: Record<AvatarId, string> = {
  male: 'Der Gentleman',
  female: 'Die Grande Dame',
  highRoller: 'High Roller',
  dealer: 'Der Dealer',
  security: 'Security',
  vipHost: 'VIP-Host',
};

/** Ab welchem Level ein Avatar wählbar ist. */
const AVATAR_UNLOCK_LEVEL: Record<AvatarId, number> = {
  highRoller: 1,
  male: 1,
  female: 1,
  dealer: 5,
  security: 10,
  vipHost: 20,
};

const AVATAR_ORDER: AvatarId[] = ['highRoller', 'male', 'female', 'dealer', 'security', 'vipHost'];

export const AvatarWardrobeScreen: React.FC = () => {
  const { gameState, setGameState } = useGame();
  const level = gameState.level ?? 1;

  const selectAvatar = (id: AvatarId) => {
    if (level < AVATAR_UNLOCK_LEVEL[id]) return;
    setGameState((prev) => (prev ? { ...prev, avatarId: id } : prev));
  };

  return (
    <ScreenShell>
      <ScreenHeader
        title="Luxury Boutique"
        icon={<CoatHanger size={26} weight="fill" />}
        subtitle="Wähle dein Auftreten im Casino"
      />

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {AVATAR_ORDER.map((id) => {
            const requiredLevel = AVATAR_UNLOCK_LEVEL[id];
            const isLocked = level < requiredLevel;
            const isActive = gameState.avatarId === id;

            return (
              <m.button
                key={id}
                type="button"
                onClick={() => selectAvatar(id)}
                disabled={isLocked}
                whileTap={isLocked ? undefined : { scale: 0.96 }}
                aria-pressed={isActive}
                className="text-left disabled:cursor-not-allowed"
              >
                <GameCard
                  className={`p-3 h-full flex flex-col items-center gap-2 transition-colors ${
                    isActive ? 'border-primary bg-primary/10' : 'bg-card/70'
                  } ${isLocked ? '' : 'hover:border-primary/50'}`}
                >
                  <div className="relative w-20 h-20 rounded-full bg-surface-raised overflow-hidden flex items-center justify-center">
                    <AssetImage
                      src={AVATAR_ASSETS[id]}
                      alt=""
                      className={`w-full h-full object-contain ${isLocked ? 'grayscale opacity-50' : ''}`}
                      loading="lazy"
                    />
                    {isActive && (
                      <span className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-primary flex items-center justify-center">
                        <Check size={14} weight="bold" className="text-primary-foreground" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <span className="text-sm font-semibold text-center text-foreground">{AVATAR_NAMES[id]}</span>
                  <span className="text-xs text-muted-foreground">
                    {isLocked ? `Ab Level ${requiredLevel}` : isActive ? 'Ausgewählt' : 'Verfügbar'}
                  </span>
                </GameCard>
              </m.button>
            );
          })}
        </div>
    </ScreenShell>
  );
};


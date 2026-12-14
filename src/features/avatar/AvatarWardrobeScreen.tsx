import React from 'react';
import { motion } from 'framer-motion';
import { Check, CoatHanger } from '@phosphor-icons/react';

import { useGame } from '@/contexts/GameContext';
import { AVATAR_ASSETS } from '@/constants/avatar.constants';
import { Card } from '@/components/ui/card';
import { BackButton } from '@/components/ui/BackButton';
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
    <div className="h-full overflow-y-auto overscroll-contain p-4 pb-24">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <BackButton />
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <CoatHanger size={26} weight="fill" className="text-primary" />
              Luxury Boutique
            </h1>
            <p className="text-sm text-muted-foreground">Wähle dein Auftreten im Casino</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {AVATAR_ORDER.map((id) => {
            const requiredLevel = AVATAR_UNLOCK_LEVEL[id];
            const isLocked = level < requiredLevel;
            const isActive = gameState.avatarId === id;

            return (
              <motion.button
                key={id}
                type="button"
                onClick={() => selectAvatar(id)}
                disabled={isLocked}
                whileTap={isLocked ? undefined : { scale: 0.96 }}
                className="text-left disabled:cursor-not-allowed"
                aria-label={`${AVATAR_NAMES[id]}${isLocked ? ` (ab Level ${requiredLevel})` : ''}`}
              >
                <Card
                  className={`p-3 h-full flex flex-col items-center gap-2 transition-colors ${
                    isActive ? 'border-primary bg-primary/10' : 'bg-card/70 border-border/50'
                  } ${isLocked ? 'opacity-50' : 'hover:border-primary/50'}`}
                >
                  <div className="relative w-20 h-20 rounded-full bg-[#0b0418] overflow-hidden flex items-center justify-center">
                    <AssetImage
                      src={AVATAR_ASSETS[id]}
                      alt={AVATAR_NAMES[id]}
                      className={`w-full h-full object-contain ${isLocked ? 'grayscale' : ''}`}
                      loading="lazy"
                    />
                    {isActive && (
                      <span className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-primary flex items-center justify-center">
                        <Check size={14} weight="bold" className="text-primary-foreground" />
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-center text-foreground">{AVATAR_NAMES[id]}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {isLocked ? `Ab Level ${requiredLevel}` : isActive ? 'Ausgewählt' : 'Verfügbar'}
                  </span>
                </Card>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default AvatarWardrobeScreen;

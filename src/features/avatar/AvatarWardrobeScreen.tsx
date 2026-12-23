import { useGame } from '@/contexts/GameContext';
import { AVATAR_ASSETS } from '@/constants/avatar.constants';
import { ScenePage } from '@/components/game/ScenePage';
import { AssetImage } from '@/components/ui/asset-image';
import type { AvatarId } from '@/types';

const AVATAR_NAMES: Record<AvatarId, string> = {
  male: 'Der Gentleman',
  female: 'Die Grande Dame',
  highRoller: 'Der High Roller',
  dealer: 'Der Dealer',
  security: 'Der Bodyguard',
  vipHost: 'Die Gastgeberin',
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

/** Die Boutique: der gewählte Avatar steht auf der Bühne, darunter hängt die Garderobe. */
export function AvatarWardrobeScreen() {
  const { gameState, setGameState } = useGame();
  const level = gameState.level ?? 1;
  // Ein unbekannter Avatar im Spielstand (Import, neuere Version) fällt wie in der Kopfleiste zurück.
  const current: AvatarId = AVATAR_ORDER.includes(gameState.avatarId) ? gameState.avatarId : 'highRoller';

  const selectAvatar = (id: AvatarId) => {
    if (level < AVATAR_UNLOCK_LEVEL[id]) return;
    setGameState((prev) => (prev ? { ...prev, avatarId: id } : prev));
  };

  return (
    <ScenePage
      scene="boutique"
      title="Luxury Boutique"
      note={`Dein Auftritt: ${AVATAR_NAMES[current]}`}
      stage={<AssetImage key={current} src={AVATAR_ASSETS[current]} alt="" className="stage-avatar" />}
    >
      <div className="wardrobe">
        {AVATAR_ORDER.map((id) => {
          const requiredLevel = AVATAR_UNLOCK_LEVEL[id];
          const isLocked = level < requiredLevel;
          const isActive = current === id;

          return (
            <button
              key={id}
              type="button"
              onClick={() => selectAvatar(id)}
              disabled={isLocked}
              aria-pressed={isActive}
              className="outfit"
            >
              <AssetImage src={AVATAR_ASSETS[id]} alt="" />
              <span className="outfit-text">
                <span className="outfit-name">{AVATAR_NAMES[id]}</span>
                {(isLocked || isActive) && (
                  <span className={isActive ? 'text-sm font-semibold text-accent' : 'text-sm text-muted-foreground'}>
                    {isLocked ? `Ab Level ${requiredLevel}` : 'Ausgewählt'}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </ScenePage>
  );
}

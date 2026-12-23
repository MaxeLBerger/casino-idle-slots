import { UPGRADE_ICONS } from '@/constants/ui.constants';
import { UPGRADE_CONFIGS, UPGRADE_ORDER } from '@/constants/upgrades.constants';
import { GameButton } from '@/components/game/GameButton';
import { AssetImage } from '@/components/ui/asset-image';
import { formatAmount } from '@/lib/utils';
import { getUpgradeCost, getUpgradeLevel } from '@/lib/upgrades';
import type { GameState, UpgradeId } from '@/types/game.types';

export interface UpgradesPanelProps {
  gameState: GameState;
  onUpgrade: (id: UpgradeId) => void;
}

/** Der Ausbau als farbige Reihen wie beim Personal: Wirkung jetzt und nach dem Kauf, ein Knopf. */
export function UpgradesPanel({ gameState, onUpgrade }: UpgradesPanelProps) {
  return (
    <ul className="band-list band-list-icons">
      {UPGRADE_ORDER.map((id) => {
        const config = UPGRADE_CONFIGS[id];
        const level = getUpgradeLevel(gameState, id);
        const cost = getUpgradeCost(id, level);
        const maxed = level >= config.maxLevel;

        return (
          <li key={id} className="band">
            <AssetImage src={UPGRADE_ICONS[id]} alt="" className="band-icon" />
            <div className="min-w-0 py-3">
              <h2 className="text-[22px] leading-none text-balance">{config.name}</h2>
              <p className="mt-1.5 text-sm leading-snug">{config.description}</p>
              <p className="mt-1 text-sm leading-snug font-semibold">
                {maxed ? (
                  config.format(level)
                ) : (
                  <>
                    {level > 0 && (
                      <>
                        {config.format(level)} <span aria-hidden="true">→</span>
                        <span className="sr-only">, danach</span>{' '}
                      </>
                    )}
                    <span className="text-gold-300">{config.format(level + 1)}</span>
                  </>
                )}
              </p>
              <div className="mt-2 flex items-center gap-2 text-xs font-semibold">
                <span aria-hidden className="city-progress h-[7px]">
                  <span style={{ width: `${(level / config.maxLevel) * 100}%` }} />
                </span>
                <span className="sr-only">Stufe</span>
                {level} / {config.maxLevel}
              </div>
            </div>
            {maxed ? (
              <p className="band-done">Voll ausgebaut</p>
            ) : (
              <GameButton
                disabled={gameState.coins < cost}
                onClick={() => onUpgrade(id)}
                aria-label={`Ausbauen: ${formatAmount(cost)}, ${config.name}`}
                className="band-buy"
              >
                <span>Ausbauen</span>
                <span className="text-xl">{formatAmount(cost)}</span>
              </GameButton>
            )}
          </li>
        );
      })}
    </ul>
  );
}

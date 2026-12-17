import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants';
import { UI_ICON_ASSETS } from '@/constants/ui.constants';
import { UPGRADE_CONFIGS, UPGRADE_ORDER } from '@/constants/upgrades.constants';
import { GameCard } from '@/components/game/GameCard';
import { GameButton } from '@/components/game/GameButton';
import { AssetImage } from '@/components/ui/asset-image';
import { formatNumber } from '@/lib/utils';
import { getUpgradeCost, getUpgradeLevel } from '@/lib/upgrades';
import type { GameState, UpgradeId } from '@/types/game.types';

interface UpgradeItemProps {
  title: string;
  description: string;
  effect: string;
  level: number;
  maxLevel: number;
  cost: number;
  onUpgrade: () => void;
  disabled: boolean;
  isMaxed: boolean;
}

function UpgradeItem({
  title,
  description,
  effect,
  level,
  maxLevel,
  cost,
  onUpgrade,
  disabled,
  isMaxed,
}: UpgradeItemProps) {
  const coinIcon = CURRENCY_ICON_ASSETS.coins;

  return (
    <GameCard className="flex items-center gap-3 bg-card/70 p-3">
      <div className="w-10 h-10 shrink-0 rounded-xl bg-surface-raised flex items-center justify-center overflow-hidden">
        {UI_ICON_ASSETS.upgradeMenu && (
          <AssetImage src={UI_ICON_ASSETS.upgradeMenu} alt="" className="w-7 h-7 object-contain" loading="lazy" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <span className="text-xs text-diamond-200 shrink-0">
            Stufe {level}/{maxLevel}
          </span>
        </div>
        <p className="text-xs text-muted-foreground line-clamp-2">{description}</p>
        {level > 0 && <p className="text-xs text-success-400 mt-0.5">Aktuell: {effect}</p>}
      </div>
      <GameButton
        onClick={onUpgrade}
        disabled={disabled}
        variant={disabled ? 'outline' : 'gold'}
        className="flex-col gap-0 px-3 py-2 h-auto min-h-11 min-w-[76px] text-xs font-semibold disabled:opacity-100 disabled:text-muted-foreground"
      >
        {isMaxed ? (
          <span className="uppercase tracking-[0.12em]">Max</span>
        ) : (
          <>
            <div className="flex items-center gap-1">
              {coinIcon && (
                <AssetImage src={coinIcon} alt="" className="w-3.5 h-3.5 object-contain" loading="lazy" />
              )}
              <span>{formatNumber(cost)}</span>
              <span className="sr-only">Coins</span>
            </div>
            <span className="uppercase tracking-[0.12em] mt-0.5">Upgrade</span>
          </>
        )}
      </GameButton>
    </GameCard>
  );
}

export interface UpgradesPanelProps {
  gameState: GameState;
  onUpgrade: (id: UpgradeId) => void;
}

export function UpgradesPanel({ gameState, onUpgrade }: UpgradesPanelProps) {
  return (
    <div className="space-y-3">
      {UPGRADE_ORDER.map((id) => {
        const config = UPGRADE_CONFIGS[id];
        const level = getUpgradeLevel(gameState, id);
        const cost = getUpgradeCost(id, level);
        const isMaxed = level >= config.maxLevel;

        return (
          <UpgradeItem
            key={id}
            title={config.name}
            description={config.description}
            effect={config.format(level)}
            level={level}
            maxLevel={config.maxLevel}
            cost={cost}
            onUpgrade={() => onUpgrade(id)}
            disabled={isMaxed || gameState.coins < cost}
            isMaxed={isMaxed}
          />
        );
      })}
    </div>
  );
}

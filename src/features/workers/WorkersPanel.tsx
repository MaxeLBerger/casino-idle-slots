import { WORKER_ROLE_ASSETS, WORKER_ORDER, getWorkerUpgradeCost, getWorkerIncome, getWorkerConfig } from '@/constants/workers.constants';
import { GameCard } from '@/components/game/GameCard';
import { Badge } from '@/components/ui/badge';
import { GameButton } from '@/components/game/GameButton';
import { AssetImage } from '@/components/ui/asset-image';
import { GameState } from '@/types';
import { canUnlockWorker } from '@/hooks/game/useGameLoop';
import { Lock, TrendingUp, Coins } from 'lucide-react';
import { cn, formatNumber } from '@/lib/utils';

function getUnlockReason(workerId: string): string {
  const config = getWorkerConfig(workerId);
  if (!config?.unlockRequirement) return '';
  const req = config.unlockRequirement;
  if (req.type === 'worker') {
    const requiredConfig = getWorkerConfig(req.workerId);
    return `Benötigt ${requiredConfig?.name || req.workerId} Stufe ${req.level}`;
  }
  if (req.type === 'prestige') {
    return `Benötigt ${req.prestigePoints} Prestigepunkte`;
  }
  return 'Gesperrt';
}

interface WorkerCardProps {
  roleId: string;
  level: number;
  coins: number;
  workers: Record<string, number>;
  prestigePoints: number;
  onHire: (roleId: string) => void;
  onUpgrade: (roleId: string) => void;
}

function WorkerCard({ roleId, level, coins, workers, prestigePoints, onHire, onUpgrade }: WorkerCardProps) {
  const config = getWorkerConfig(roleId);
  if (!config) return null;
  
  const icon = WORKER_ROLE_ASSETS[roleId];
  const isHired = level > 0;
  const upgradeCost = getWorkerUpgradeCost(roleId, level);
  const currentIncome = getWorkerIncome(roleId, level);
  const nextIncome = getWorkerIncome(roleId, level + 1);
  const incomeGain = nextIncome - currentIncome;
  const canAfford = coins >= upgradeCost;
  const isMaxLevel = level >= config.maxLevel;
  const canUnlock = canUnlockWorker(roleId, workers, prestigePoints);
  const isLocked = !isHired && !canUnlock;
  const unlockReason = isLocked ? getUnlockReason(roleId) : '';

  let buttonText = '';
  let buttonDisabled = false;
  let buttonAction: (() => void) | null = null;

  if (!isLocked && !isHired) {
    buttonText = `Einstellen: ${formatNumber(upgradeCost)}`;
    buttonDisabled = !canAfford;
    buttonAction = () => onHire(roleId);
  } else if (isHired && isMaxLevel) {
    buttonText = 'MAX';
    buttonDisabled = true;
  } else if (isHired) {
    buttonText = `Upgrade: ${formatNumber(upgradeCost)}`;
    buttonDisabled = !canAfford;
    buttonAction = () => onUpgrade(roleId);
  }

  // Gesperrt wird nur über Fläche und Schloss gezeigt, nicht zusätzlich über Transparenz:
  // der Grund bleibt in voller Textfarbe lesbar.
  const cardClasses = isLocked ? 'bg-card/40' : isHired ? 'border-primary/40 bg-card' : 'bg-card/70';

  return (
    <GameCard className={cn('flex flex-col', cardClasses)}>
      <div className="flex items-center gap-3 mb-3">
        <div
          className={cn(
            'w-12 h-12 shrink-0 rounded-xl flex items-center justify-center overflow-hidden',
            isHired ? 'bg-surface-plum ring-2 ring-secondary/40' : 'bg-surface-raised',
          )}
        >
          {isLocked ? (
            <Lock className="w-6 h-6 text-muted-foreground" aria-hidden="true" />
          ) : icon ? (
            <AssetImage src={icon} alt="" className="w-8 h-8 object-contain" loading="lazy" />
          ) : null}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground truncate">{config.name}</h2>
            {isHired && (
              <Badge variant="outline" className="text-xs px-1.5 py-0.5 border-secondary/60 text-foreground bg-surface-plum">
                Stufe {level}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{config.description}</p>
        </div>
      </div>

      {isHired && (
        <div className="flex items-center gap-4 mb-3 px-1">
          <div className="flex items-center gap-1.5 text-xs">
            <Coins className="w-3.5 h-3.5 text-coin-400" aria-hidden="true" />
            <span className="text-coin-200">{formatNumber(currentIncome)}/s</span>
          </div>
          {isMaxLevel ? (
            <Badge className="text-xs px-1.5 py-0.5">MAXIMAL</Badge>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-win-400">
              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>+{formatNumber(incomeGain)}/s</span>
            </div>
          )}
        </div>
      )}

      {isLocked ? (
        <p className="flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-dashed border-border px-3 text-center text-xs font-semibold text-muted-foreground">
          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {unlockReason || 'Gesperrt'}
        </p>
      ) : (
        <GameButton
          variant={buttonDisabled ? 'outline' : 'gold'}
          disabled={buttonDisabled}
          onClick={buttonAction ?? undefined}
          className="w-full font-semibold tracking-wide disabled:opacity-100 disabled:text-muted-foreground"
        >
          {buttonText}
        </GameButton>
      )}
    </GameCard>
  );
}

export interface WorkersPanelProps {
  gameState: GameState;
  onHire: (roleId: string) => void;
  onUpgrade: (roleId: string) => void;
}

export function WorkersPanel({ gameState, onHire, onUpgrade }: WorkersPanelProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {WORKER_ORDER.map((roleId) => {
          const level = gameState.workers[roleId] || 0;
          return (
            <WorkerCard 
              key={roleId} 
              roleId={roleId} 
              level={level} 
              coins={gameState.coins} 
              workers={gameState.workers}
              prestigePoints={gameState.prestigePoints}
              onHire={onHire} 
              onUpgrade={onUpgrade} 
            />
          );
        })}
    </div>
  );
}

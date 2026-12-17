import { WORKER_ROLE_ASSETS, WORKER_ORDER, getWorkerUpgradeCost, getWorkerIncome, getWorkerConfig } from '@/constants/workers.constants';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AssetImage } from '@/components/ui/asset-image';
import { GameState } from '@/types';
import { canUnlockWorker } from '@/hooks/game/useGameLoop';
import { Lock, TrendingUp, Coins } from 'lucide-react';
import { formatNumber } from '@/lib/utils';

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

  if (isLocked) {
    buttonText = unlockReason || 'Gesperrt';
    buttonDisabled = true;
  } else if (!isHired) {
    buttonText = `Einstellen: ${formatNumber(upgradeCost)}`;
    buttonDisabled = !canAfford;
    buttonAction = () => onHire(roleId);
  } else if (isMaxLevel) {
    buttonText = 'MAX';
    buttonDisabled = true;
  } else {
    buttonText = `Upgrade: ${formatNumber(upgradeCost)}`;
    buttonDisabled = !canAfford;
    buttonAction = () => onUpgrade(roleId);
  }

  const cardClasses = isLocked 
    ? 'bg-surface/60 border-line-dim opacity-60' 
    : isHired 
      ? 'bg-gradient-to-br from-surface-night/90 to-surface/90 border-line-strong/50' 
      : 'bg-surface/80 border-line';
  const iconClasses = isHired ? 'bg-surface-plum ring-2 ring-brand-violet/30' : 'bg-surface-raised';
  const btnClasses = !buttonDisabled && !isLocked 
    ? 'bg-gradient-to-r from-brand-violet to-brand-indigo hover:from-brand-violet-hover hover:to-brand-indigo-hover text-snow border-0' 
    : 'bg-transparent border-line text-ink-400';

  return (
    <div className={`flex flex-col p-4 rounded-2xl border transition-all duration-200 ${cardClasses}`}>
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center overflow-hidden ${iconClasses}`}>
          {isLocked ? (
            <Lock className="w-6 h-6 text-ink-500" />
          ) : icon ? (
            <AssetImage src={icon} alt={config.name} className="w-8 h-8 object-contain" loading="lazy" />
          ) : null}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-snow truncate">{config.name}</span>
            {isHired && (
              <Badge variant="outline" className="text-2xs px-1.5 py-0.5 border-brand-violet/40 text-brand-violet-soft bg-surface-plum">
                Stufe {level}
              </Badge>
            )}
          </div>
          <p className="text-1xs text-ink-400 line-clamp-1 mt-0.5">{config.description}</p>
        </div>
      </div>
      
      {isHired && !isMaxLevel && (
        <div className="flex items-center gap-4 mb-3 px-1">
          <div className="flex items-center gap-1.5 text-xs">
            <Coins className="w-3.5 h-3.5 text-coin-400" />
            <span className="text-coin-200">{formatNumber(currentIncome)}/s</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-win-400">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>+{formatNumber(incomeGain)}/s</span>
          </div>
        </div>
      )}
      
      {isHired && isMaxLevel && (
        <div className="flex items-center gap-4 mb-3 px-1">
          <div className="flex items-center gap-1.5 text-xs">
            <Coins className="w-3.5 h-3.5 text-coin-400" />
            <span className="text-coin-200">{formatNumber(currentIncome)}/s</span>
          </div>
          <Badge className="text-2xs px-1.5 py-0.5 bg-gradient-to-r from-gold-500 to-ember-500 text-snow border-0">
            MAXIMAL
          </Badge>
        </div>
      )}
      
      <Button 
        variant={isLocked || buttonDisabled ? 'outline' : 'default'} 
        size="sm" 
        disabled={buttonDisabled} 
        onClick={buttonAction ?? undefined} 
        className={`w-full h-11 min-h-11 text-xs font-semibold tracking-wide ${btnClasses}`}
      >   
        {isLocked && <Lock className="w-3.5 h-3.5 mr-1.5" />}
        {buttonText}
      </Button>
    </div>
  );
}

export interface WorkersPanelProps {
  gameState: GameState;
  onHire: (roleId: string) => void;
  onUpgrade: (roleId: string) => void;
}

export function WorkersPanel({ gameState, onHire, onUpgrade }: WorkersPanelProps) {
  return (
    <Card className="p-4 bg-surface-deep/90 border-line">
      <h1 className="text-sm font-semibold tracking-[0.14em] uppercase text-ink-100 mb-4">Casino-Personal</h1>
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
    </Card>
  );
}

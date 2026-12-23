import { WORKER_ROLE_ASSETS, WORKER_ORDER, getWorkerUpgradeCost, getWorkerIncome, getWorkerConfig } from '@/constants/workers.constants';
import { GameButton } from '@/components/game/GameButton';
import { AssetImage } from '@/components/ui/asset-image';
import { GameState } from '@/types';
import { canUnlockWorker } from '@/hooks/game/useGameLoop';
import { cn, formatAmount, formatHudNumber } from '@/lib/utils';

function getUnlockReason(workerId: string): string {
  const req = getWorkerConfig(workerId)?.unlockRequirement;
  if (req?.type === 'worker') return `Ab ${getWorkerConfig(req.workerId)?.name ?? req.workerId} Stufe ${req.level}`;
  if (req?.type === 'prestige') return `Ab ${req.prestigePoints} Prestige-Punkten`;
  return 'Gesperrt';
}

interface WorkerRowProps {
  roleId: string;
  gameState: GameState;
  onHire: (roleId: string) => void;
  onUpgrade: (roleId: string) => void;
}

function WorkerRow({ roleId, gameState, onHire, onUpgrade }: WorkerRowProps) {
  const config = getWorkerConfig(roleId);
  if (!config) return null;

  const level = gameState.workers[roleId] || 0;
  const hired = level > 0;
  const locked = !hired && !canUnlockWorker(roleId, gameState.workers, gameState.prestigePoints);
  const cost = getWorkerUpgradeCost(roleId, level);
  const income = getWorkerIncome(roleId, level);
  const gain = getWorkerIncome(roleId, level + 1) - income;

  return (
    <li className={cn('band', locked && 'band-locked')}>
      <AssetImage src={WORKER_ROLE_ASSETS[roleId] ?? ''} alt="" className="band-portrait" />
      <div className="min-w-0 py-3">
        <h2 className="text-[22px] leading-none text-balance">{config.name}</h2>
        {hired ? (
          <>
            <p className="mt-1.5 text-sm">
              Stufe {level}, {formatHudNumber(income)} / Sek.
            </p>
            <span aria-hidden className="city-progress mt-2 h-[7px]">
              <span style={{ width: `${(level / config.maxLevel) * 100}%` }} />
            </span>
          </>
        ) : (
          <p className="mt-1.5 text-sm leading-snug">{locked ? getUnlockReason(roleId) : config.description}</p>
        )}
      </div>
      {hired && level >= config.maxLevel ? (
        <p className="band-done">Voll ausgebildet</p>
      ) : locked ? null : (
        <GameButton
          disabled={gameState.coins < cost}
          onClick={() => (hired ? onUpgrade : onHire)(roleId)}
          aria-label={`${hired ? 'Ausbilden' : 'Einstellen'}: ${formatAmount(cost)}, ${config.name}`}
          className="band-buy"
        >
          <span>{hired ? 'Ausbilden' : 'Einstellen'}</span>
          <span className="text-xl">{formatAmount(cost)}</span>
          <span className="font-sans text-xs font-semibold">+{formatHudNumber(gain)} / Sek.</span>
        </GameButton>
      )}
    </li>
  );
}

export interface WorkersPanelProps {
  gameState: GameState;
  onHire: (roleId: string) => void;
  onUpgrade: (roleId: string) => void;
}

/** Das Personal als farbige Reihen mit Porträt, eine Reihe pro Rolle. */
export function WorkersPanel({ gameState, onHire, onUpgrade }: WorkersPanelProps) {
  return (
    <ul className="band-list">
      {WORKER_ORDER.map((roleId) => (
        <WorkerRow key={roleId} roleId={roleId} gameState={gameState} onHire={onHire} onUpgrade={onUpgrade} />
      ))}
    </ul>
  );
}

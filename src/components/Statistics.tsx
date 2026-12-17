import React from 'react';
import { 
  ChartBar, 
  Trophy, 
  Coins, 
  Lightning, 
  Target,
  Clock,
  TrendUp,
  Star,
  Crown
} from '@phosphor-icons/react';
import { useGame } from '@/contexts/GameContext';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { BackButton } from '@/components/ui/BackButton';
import { AssetImage } from '@/components/ui/asset-image';
import { formatNumber, formatDecimal } from '@/lib/utils';
import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants';
import { getLevelProgress } from '@/lib/progression';

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subValue?: string;
  color?: string;
}

const StatCard: React.FC<StatCardProps> = ({ icon, label, value, subValue, color = 'text-primary' }) => (
  <Card className="p-4 bg-card/80 border-border/50 backdrop-blur-sm">
    <div className="flex items-center gap-3">
      <div className={`p-2 rounded-lg bg-primary/10 ${color}`}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground truncate">{label}</p>
        <p className={`text-lg font-bold ${color}`}>{value}</p>
        {subValue && <p className="text-xs text-muted-foreground">{subValue}</p>}
      </div>
    </div>
  </Card>
);

export const Statistics: React.FC = () => {
  const { gameState } = useGame();

  const winRate = gameState.totalSpins > 0 
    ? formatDecimal((gameState.totalWins / gameState.totalSpins) * 100, 1) 
    : '0,0';

  const lifetimeWinRate = (gameState.lifetimeSpins ?? 0) > 0
    ? formatDecimal(((gameState.lifetimeWins ?? 0) / (gameState.lifetimeSpins ?? 1)) * 100, 1)
    : '0,0';

  const { xpIntoLevel: xpProgress, xpForNext: xpNeeded } = getLevelProgress(
    gameState.experience,
    gameState.level,
  );

  return (
    <ScrollArea className="h-[calc(100vh-4rem)] w-full">
      <div className="p-4 pb-24">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
        <BackButton />
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <ChartBar size={28} weight="fill" className="text-primary" />
            Statistik
          </h1>
          <p className="text-sm text-muted-foreground">Deine Casino-Bilanz</p>
        </div>
      </div>

      {/* Level Progress Card */}
      <Card className="p-4 mb-6 bg-gradient-to-br from-primary/20 to-accent/10 border-primary/30">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Star size={20} weight="fill" className="text-primary" />
            <span className="font-bold">Level {gameState.level}</span>
          </div>
          <span className="text-sm text-muted-foreground">
            {xpProgress} / {xpNeeded} XP
          </span>
        </div>
        <Progress value={(xpProgress / xpNeeded) * 100} aria-label="Erfahrung bis zum nächsten Level" className="h-2" />
        <p className="text-xs text-muted-foreground mt-2">
          {xpNeeded - xpProgress} XP bis Level {gameState.level + 1}
        </p>
      </Card>

      {/* Currency Summary */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <Card className="p-3 bg-card/80 border-border/50 text-center">
          <AssetImage src={CURRENCY_ICON_ASSETS.coins} alt="Coins" className="w-8 h-8 mx-auto mb-1 icon-blend" />
          <p className="text-xs text-muted-foreground">Coins</p>
          <p className="font-bold text-primary">{formatNumber(gameState.coins)}</p>
        </Card>
        <Card className="p-3 bg-card/80 border-border/50 text-center">
          <AssetImage src={CURRENCY_ICON_ASSETS.prestigePoints} alt="Prestige" className="w-8 h-8 mx-auto mb-1 icon-blend" />
          <p className="text-xs text-muted-foreground">Prestige</p>
          <p className="font-bold text-purple-400">{formatNumber(gameState.prestigePoints)}</p>
        </Card>
        <Card className="p-3 bg-card/80 border-border/50 text-center">
          <AssetImage src={CURRENCY_ICON_ASSETS.diamonds} alt="Diamanten" className="w-8 h-8 mx-auto mb-1 icon-blend" />
          <p className="text-xs text-muted-foreground">Diamanten</p>
          <p className="font-bold text-cyan-400">{formatNumber(gameState.diamonds)}</p>
        </Card>
      </div>

      {/* Current Run Stats */}
      <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
        <Lightning size={20} weight="fill" className="text-accent" />
        Aktueller Lauf
      </h2>
      <div className="grid grid-cols-2 gap-3 mb-6">
        <StatCard
          icon={<Target size={20} weight="fill" />}
          label="Spins"
          value={formatNumber(gameState.totalSpins)}
          color="text-blue-400"
        />
        <StatCard
          icon={<Trophy size={20} weight="fill" />}
          label="Gewinne"
          value={formatNumber(gameState.totalWins)}
          subValue={`${winRate}% Gewinnquote`}
          color="text-green-400"
        />
        <StatCard
          icon={<Coins size={20} weight="fill" />}
          label="Einnahmen"
          value={formatNumber(gameState.totalEarnings)}
          color="text-primary"
        />
        <StatCard
          icon={<Crown size={20} weight="fill" />}
          label="Größter Gewinn"
          value={formatNumber(gameState.biggestWin)}
          color="text-yellow-400"
        />
      </div>

      <Separator className="my-4" />

      {/* Lifetime Stats */}
      <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
        <TrendUp size={20} weight="fill" className="text-purple-400" />
        Gesamtstatistik
      </h2>
      <div className="grid grid-cols-2 gap-3 mb-6">
        <StatCard
          icon={<Target size={20} weight="fill" />}
          label="Spins gesamt"
          value={formatNumber(gameState.lifetimeSpins ?? 0)}
          color="text-blue-400"
        />
        <StatCard
          icon={<Trophy size={20} weight="fill" />}
          label="Gewinne gesamt"
          value={formatNumber(gameState.lifetimeWins ?? 0)}
          subValue={`${lifetimeWinRate}% Gewinnquote`}
          color="text-green-400"
        />
        <StatCard
          icon={<Coins size={20} weight="fill" />}
          label="Einnahmen gesamt"
          value={formatNumber(gameState.lifetimeEarnings ?? 0)}
          color="text-primary"
        />
        <StatCard
          icon={<Crown size={20} weight="fill" />}
          label="Größter Gewinn aller Zeiten"
          value={formatNumber(gameState.lifetimeBiggestWin ?? 0)}
          color="text-yellow-400"
        />
      </div>

      <Separator className="my-4" />

      {/* Streaks & Records */}
      <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
        <Star size={20} weight="fill" className="text-yellow-400" />
        Rekorde und Serien
      </h2>
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          icon={<Lightning size={20} weight="fill" />}
          label="Aktuelle Gewinnserie"
          value={gameState.winStreak}
          color="text-orange-400"
        />
        <StatCard
          icon={<Trophy size={20} weight="fill" />}
          label="Längste Gewinnserie"
          value={gameState.maxWinStreak}
          color="text-yellow-400"
        />
        <StatCard
          icon={<Clock size={20} weight="fill" />}
          label="Login-Serie"
          value={`${gameState.loginStreak} ${gameState.loginStreak === 1 ? 'Tag' : 'Tage'}`}
          color="text-cyan-400"
        />
        <StatCard
          icon={<TrendUp size={20} weight="fill" />}
          label="Gekaufte Upgrades"
          value={gameState.totalUpgrades}
          color="text-purple-400"
        />
      </div>
      </div>
    </ScrollArea>
  );
};


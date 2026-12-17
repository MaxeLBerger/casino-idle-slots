import React, { useState } from 'react';
import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { UI_ICON_ASSETS } from '@/constants/ui.constants';
import { XP_REWARDS } from '@/constants/game.constants';
import { getLevelProgress, getLevelUpDiamonds } from '@/lib/progression';
import { CurrencyPill } from '@/components/game/CurrencyPill';
import { cn } from '@/lib/utils';
import { Star, Lightning, Trophy, DotsThreeVertical } from '@phosphor-icons/react';
import { AssetImage } from '@/components/ui/asset-image';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { GameDialog } from '@/components/game/GameDialog';
import { GameCard } from '@/components/game/GameCard';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';

// Level Info Dialog Component
interface LevelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  level: number;
  experience: number;
}

const LevelDialog: React.FC<LevelDialogProps> = ({ open, onOpenChange, level, experience }) => {
  // Die XP-Kurve wächst pro Level — die alte Rechnung `experience % 100` hätte
  // ab Level 2 einen falschen Fortschritt angezeigt.
  const { xpIntoLevel, xpForNext, progress } = getLevelProgress(experience, level);
  const xpProgress = progress * 100;
  const xpNeeded = xpForNext - xpIntoLevel;

  return (
    <GameDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={<Star size={24} weight="fill" />}
      title="Level-Fortschritt"
      description="Dein aktuelles Level und dein XP-Fortschritt"
    >
        <div className="space-y-4 py-2">
          {/* Current Level Display */}
          <GameCard className="p-4 bg-gradient-to-br from-primary/20 to-accent/10 border-primary/30 text-center">
            <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-prestige-600 to-azure-600 border-4 border-primary flex items-center justify-center mb-2">
              <span className="text-2xl font-bold text-snow">{level}</span>
            </div>
            <h3 className="text-lg font-bold">Level {level}</h3>
          </GameCard>

          {/* XP Progress */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Erfahrung</span>
              <span className="text-sm text-muted-foreground">
                {xpIntoLevel} / {xpForNext} XP
              </span>
            </div>
            <Progress value={xpProgress} aria-label="Erfahrung bis zum nächsten Level" className="h-3" />
            <p className="text-xs text-muted-foreground mt-1 text-center">
              Noch {xpNeeded} XP bis Level {level + 1}
            </p>
          </div>

          {/* XP Rewards Info */}
          <GameCard className="p-3 bg-card/50 border-border/50">
            <h4 className="text-sm font-bold mb-2 flex items-center gap-1">
              <Lightning size={14} weight="fill" className="text-accent" />
              So bekommst du XP
            </h4>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Jeder Spin</span>
                <Badge variant="secondary" className="text-2xs">+{XP_REWARDS.SPIN} XP</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Jeder Gewinn</span>
                <Badge variant="secondary" className="text-2xs">+{XP_REWARDS.WIN} XP</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Upgrade-Kauf</span>
                <Badge variant="secondary" className="text-2xs">+{XP_REWARDS.UPGRADE} XP</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Erfolg</span>
                <Badge variant="secondary" className="text-2xs">+{XP_REWARDS.ACHIEVEMENT} XP</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Prestige</span>
                <Badge variant="secondary" className="text-2xs">+{XP_REWARDS.PRESTIGE} XP</Badge>
              </div>
            </div>
          </GameCard>

          {/* Next Level Reward Teaser */}
          <GameCard className="p-3 bg-accent/10 border-accent/30">
            <div className="flex items-center gap-2">
              <Trophy size={20} weight="fill" className="text-accent" />
              <div>
                <p className="text-sm font-bold">Belohnung für Level {level + 1}</p>
                <p className="text-xs text-muted-foreground">+{getLevelUpDiamonds(level + 1)} Diamanten beim Aufstieg</p>
              </div>
            </div>
          </GameCard>
        </div>
    </GameDialog>
  );
};

export const TopBar: React.FC<{ className?: string }> = ({ className }) => {
  const { gameState } = useGame();
  const { navigateTo, currentScreen } = useNavigation();
  const [levelDialogOpen, setLevelDialogOpen] = useState(false);

  // Bei 320 px passen Level, drei Währungen und fünf Nav-Icons nicht in eine
  // Zeile — Shop und Settings fielen dort komplett aus der Leiste. Sichtbar
  // bleiben die beiden häufigsten Ziele, der Rest liegt im Overflow-Menü.
  const primaryNav = [
    { id: 'map', icon: UI_ICON_ASSETS.map, label: 'Stadtkarte', screen: 'CITY_MAP' as const },
    { id: 'shop', icon: UI_ICON_ASSETS.shop, label: 'Shop', screen: 'MAIN_SHOP' as const },
  ];

  const overflowNav = [
    { id: 'achievements', icon: UI_ICON_ASSETS.prestige, label: 'Erfolge', screen: 'ACHIEVEMENTS' as const },
    { id: 'stats', icon: UI_ICON_ASSETS.stats, label: 'Statistik', screen: 'STATISTICS' as const },
    { id: 'settings', icon: UI_ICON_ASSETS.settings, label: 'Einstellungen', screen: 'SETTINGS' as const },
  ];

  const overflowActive = overflowNav.some((item) => item.screen === currentScreen);

  return (
    <>
      <div className={cn('fixed top-0 left-0 right-0 h-16 bg-background/90 backdrop-blur-md border-b border-border/50 z-50 flex items-center justify-between gap-1 px-2 sm:px-4', className)}>
        {/* Left: Profile/Level (Clickable) */}
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setLevelDialogOpen(true)}
                aria-label={`Level ${gameState.level}`}
                className='w-11 h-11 shrink-0 rounded-full bg-gradient-to-br from-prestige-600 to-azure-600 border-2 border-primary flex items-center justify-center text-snow font-bold hover:scale-105 transition-transform'
              >
                {gameState.level}
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Level {gameState.level}: Tippe für Details</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {/*
          Center: Currencies
          Unter ~340 px passen drei Währungen und die Navigation nicht
          nebeneinander. Die Nav-Buttons bleiben bei 44 px (Touch-Target), also
          darf stattdessen diese Reihe scrollen — so kollidiert nichts und es
          geht auch keine Information verloren.
        */}
        <div className='flex flex-1 items-center gap-1 sm:gap-3 min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
          {/* Coins -> Upgrades, Prestige -> Lounge, Diamanten -> Shop */}
          <CurrencyPill currency="coins" value={gameState.coins} onClick={() => navigateTo('UPGRADES_LAB')} />
          <CurrencyPill
            currency="prestigePoints"
            value={gameState.prestigePoints}
            onClick={() => navigateTo('PRESTIGE_LOUNGE')}
          />
          <CurrencyPill
            currency="diamonds"
            value={gameState.diamonds}
            onClick={() => navigateTo('MAIN_SHOP', { shopTab: 'diamonds' })}
          />
        </div>

        {/* Right: Navigation */}
        <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
          <TooltipProvider>
            {primaryNav.map((item) => (
              <Tooltip key={item.id}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => navigateTo(item.screen)}
                    aria-label={item.label}
                    className={cn(
                      'w-11 h-11 flex items-center justify-center rounded-full transition-colors',
                      currentScreen === item.screen ? 'bg-primary/20' : 'hover:bg-card'
                    )}
                  >
                    <AssetImage src={item.icon} alt='' className='w-6 h-6' />
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{item.label}</p>
                </TooltipContent>
              </Tooltip>
            ))}
          </TooltipProvider>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                aria-label='Mehr'
                className={cn(
                  'w-11 h-11 flex items-center justify-center rounded-full transition-colors',
                  overflowActive ? 'bg-primary/20' : 'hover:bg-card'
                )}
              >
                <DotsThreeVertical size={22} weight='bold' className='text-foreground' />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end' className='min-w-44'>
              {overflowNav.map((item) => (
                <DropdownMenuItem
                  key={item.id}
                  onSelect={() => navigateTo(item.screen)}
                  className={cn('gap-2 h-11', currentScreen === item.screen && 'bg-primary/20')}
                >
                  <AssetImage src={item.icon} alt='' className='w-5 h-5' />
                  <span>{item.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Level Dialog */}
      <LevelDialog
        open={levelDialogOpen}
        onOpenChange={setLevelDialogOpen}
        level={gameState.level}
        experience={gameState.experience}
      />
    </>
  );
};

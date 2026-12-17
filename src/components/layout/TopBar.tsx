import React, { useState } from 'react';
import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants';
import { UI_ICON_ASSETS } from '@/constants/ui.constants';
import { XP_REWARDS } from '@/constants/game.constants';
import { getLevelProgress, getLevelUpDiamonds } from '@/lib/progression';
import { formatNumber } from '@/lib/utils';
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Card } from '@/components/ui/card';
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Star size={24} weight="fill" className="text-primary" />
            Level-Fortschritt
          </DialogTitle>
          <DialogDescription>
            Dein aktuelles Level und dein XP-Fortschritt
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Current Level Display */}
          <Card className="p-4 bg-gradient-to-br from-primary/20 to-accent/10 border-primary/30 text-center">
            <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-purple-600 to-blue-600 border-4 border-primary flex items-center justify-center mb-2">
              <span className="text-2xl font-bold text-white">{level}</span>
            </div>
            <h3 className="text-lg font-bold">Level {level}</h3>
          </Card>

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
          <Card className="p-3 bg-card/50 border-border/50">
            <h4 className="text-sm font-bold mb-2 flex items-center gap-1">
              <Lightning size={14} weight="fill" className="text-accent" />
              So bekommst du XP
            </h4>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Jeder Spin</span>
                <Badge variant="secondary" className="text-[10px]">+{XP_REWARDS.SPIN} XP</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Jeder Gewinn</span>
                <Badge variant="secondary" className="text-[10px]">+{XP_REWARDS.WIN} XP</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Upgrade-Kauf</span>
                <Badge variant="secondary" className="text-[10px]">+{XP_REWARDS.UPGRADE} XP</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Erfolg</span>
                <Badge variant="secondary" className="text-[10px]">+{XP_REWARDS.ACHIEVEMENT} XP</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Prestige</span>
                <Badge variant="secondary" className="text-[10px]">+{XP_REWARDS.PRESTIGE} XP</Badge>
              </div>
            </div>
          </Card>

          {/* Next Level Reward Teaser */}
          <Card className="p-3 bg-accent/10 border-accent/30">
            <div className="flex items-center gap-2">
              <Trophy size={20} weight="fill" className="text-accent" />
              <div>
                <p className="text-sm font-bold">Belohnung für Level {level + 1}</p>
                <p className="text-xs text-muted-foreground">+{getLevelUpDiamonds(level + 1)} Diamanten beim Aufstieg</p>
              </div>
            </div>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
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
                className='w-10 h-10 shrink-0 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 border-2 border-primary flex items-center justify-center text-white font-bold hover:scale-105 transition-transform'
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
          {/* Coins -> Upgrades */}
          <button
            onClick={() => navigateTo('UPGRADES_LAB')}
            aria-label={`${formatNumber(gameState.coins)} Coins`}
            className='focus-inset flex shrink-0 items-center gap-1 bg-card/80 rounded-full px-2 sm:px-3 py-1 border border-border/50 hover:bg-card transition-colors'
          >
            <AssetImage src={CURRENCY_ICON_ASSETS.coins} alt='' className='w-5 h-5 sm:w-6 sm:h-6 shrink-0 icon-blend' />
            <span className='text-primary font-bold text-xs sm:text-sm'>{formatNumber(gameState.coins)}</span>
          </button>

          {/* Prestige Points -> Prestige Lounge */}
          <button
            onClick={() => navigateTo('PRESTIGE_LOUNGE')}
            aria-label={`${formatNumber(gameState.prestigePoints)} Prestige-Punkte`}
            className='focus-inset flex shrink-0 items-center gap-1 bg-card/80 rounded-full px-2 sm:px-3 py-1 border border-border/50 hover:bg-card transition-colors'
          >
            <AssetImage src={CURRENCY_ICON_ASSETS.prestigePoints} alt='' className='w-5 h-5 sm:w-6 sm:h-6 shrink-0 icon-blend' />
            <span className='text-purple-400 font-bold text-xs sm:text-sm'>{formatNumber(gameState.prestigePoints)}</span>
          </button>

          {/* Diamonds -> Shop */}
          <button
            onClick={() => navigateTo('MAIN_SHOP', { shopTab: 'diamonds' })}
            aria-label={`${formatNumber(gameState.diamonds)} Diamanten`}
            className='focus-inset flex shrink-0 items-center gap-1 bg-card/80 rounded-full px-2 sm:px-3 py-1 border border-border/50 hover:bg-card transition-colors'
          >
            <AssetImage src={CURRENCY_ICON_ASSETS.diamonds} alt='' className='w-5 h-5 sm:w-6 sm:h-6 shrink-0 icon-blend' />
            <span className='text-cyan-400 font-bold text-xs sm:text-sm'>{formatNumber(gameState.diamonds)}</span>
          </button>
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
                    <AssetImage src={item.icon} alt='' className='w-6 h-6 icon-blend' />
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
                  <AssetImage src={item.icon} alt='' className='w-5 h-5 icon-blend' />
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

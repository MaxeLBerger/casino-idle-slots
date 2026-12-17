import React, { useId, useState } from 'react';
import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { XP_REWARDS } from '@/constants/game.constants';
import { getLevelProgress, getLevelUpDiamonds } from '@/lib/progression';
import { CurrencyPill } from '@/components/game/CurrencyPill';
import { AVATAR_ASSETS } from '@/constants/avatar.constants';
import { MORE_MENU_DESTINATIONS, NAV_DESTINATIONS } from '@/constants/navigation.constants';
import { cn, formatHudNumber } from '@/lib/utils';
import { Star, Lightning, Trophy, DotsThreeVertical } from '@phosphor-icons/react';
import { AssetImage } from '@/components/ui/asset-image';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
  // Die XP-Kurve wächst pro Level: die alte Rechnung `experience % 100` hätte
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

interface TopBarProps {
  /**
   * Eine Zeile ohne Coins und ohne Level-Text: der Automat zeigt sein Guthaben selbst im Kopf
   * und braucht die Höhe für das Bedienpult. Die Leiste unten fehlt dort, ihre Ziele stehen
   * dann im Menü "Mehr".
   */
  compact?: boolean;
}

/**
 * Kopfleiste nach Mockup A: Zeile 1 Avatar mit Level und XP, Zeile 2 alle Währungen mit Einkommen
 * pro Sekunde. Ab `md` steht beides in einer Zeile. Die Höhe kommt aus `--hud-h` (index.css),
 * damit die Meldungen (main.tsx) genau darunter beginnen.
 */
export const TopBar: React.FC<TopBarProps> = ({ compact = false }) => {
  const { gameState, currentCPS } = useGame();
  const { navigateTo, currentScreen } = useNavigation();
  const [levelDialogOpen, setLevelDialogOpen] = useState(false);
  const xpId = useId();

  const { xpIntoLevel, xpForNext } = getLevelProgress(gameState.experience, gameState.level);
  const avatarSrc = AVATAR_ASSETS[gameState.avatarId ?? 'highRoller'] ?? AVATAR_ASSETS.highRoller;
  const menu = compact ? [...NAV_DESTINATIONS, ...MORE_MENU_DESTINATIONS] : MORE_MENU_DESTINATIONS;
  const menuActive = menu.some((item) => item.screen === currentScreen);

  return (
    <>
      <header
        data-hud={compact ? 'compact' : 'full'}
        className={cn(
          'relative z-50 h-[var(--hud-h)] shrink-0 border-b border-border/50 bg-background/90 px-2 backdrop-blur-md sm:px-4',
          compact
            ? 'flex items-center gap-1.5'
            : 'grid grid-cols-[minmax(0,1fr)_auto] content-center gap-x-2 gap-y-1.5 [grid-template-areas:"level_menu"_"pills_pills"] md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-x-4 md:[grid-template-areas:"level_pills_menu"]',
        )}
      >
        {/* Avatar mit Level-Abzeichen, daneben Level und XP; öffnet den Level-Dialog */}
        {/*
          Name "Level 9" aus dem sichtbaren Text (kein aria-label, das den XP-Text verschweigen würde),
          XP als Beschreibung. Kompakt gibt es keinen Text, dort trägt aria-label den Namen.
        */}
        <button
          type="button"
          onClick={() => setLevelDialogOpen(true)}
          aria-label={compact ? `Level ${gameState.level}` : undefined}
          aria-describedby={compact ? undefined : xpId}
          className={cn(
            'group flex min-h-11 min-w-11 shrink-0 items-center gap-2.5 rounded-xl text-left',
            !compact && 'min-w-0 [grid-area:level] md:pr-2',
          )}
        >
          <span className="relative shrink-0">
            <span className="block h-11 w-11 overflow-hidden rounded-full border-2 border-primary bg-surface-hud transition-transform group-hover:scale-105">
              <AssetImage src={avatarSrc} alt="" className="h-full w-full object-cover" />
            </span>
            <span aria-hidden className="absolute -bottom-1 -right-1.5 min-w-5 rounded-full border-2 border-background bg-prestige-600 px-1 text-center text-xs font-bold leading-4 text-snow tabular-nums">
              {gameState.level}
            </span>
          </span>
          {!compact && (
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="text-base font-bold text-snow">Level {gameState.level}</span>
              <span id={xpId} aria-hidden className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                {formatHudNumber(xpIntoLevel)} / {formatHudNumber(xpForNext)} XP
              </span>
            </span>
          )}
        </button>

        {/* Coins -> Upgrades, Prestige -> Lounge, Diamanten -> Shop */}
        <div
          className={cn(
            'flex min-w-0 items-center gap-1 min-[360px]:gap-1.5 sm:gap-2',
            compact ? 'flex-1 justify-end' : '[grid-area:pills] md:justify-self-center',
          )}
        >
          {!compact && (
            <CurrencyPill
              currency="coins"
              size="hud"
              value={gameState.coins}
              suffix={currentCPS > 0 ? `+${formatHudNumber(currentCPS)}/s` : undefined}
              suffixLabel={`${formatHudNumber(currentCPS)} Coins pro Sekunde`}
              onClick={() => navigateTo('UPGRADES_LAB')}
              className="min-w-0 flex-auto md:flex-none"
            />
          )}
          <CurrencyPill
            currency="prestigePoints"
            size="hud"
            value={gameState.prestigePoints}
            onClick={() => navigateTo('PRESTIGE_LOUNGE')}
            className={cn(!compact && 'min-w-0 flex-auto md:flex-none')}
          />
          <CurrencyPill
            currency="diamonds"
            size="hud"
            value={gameState.diamonds}
            onClick={() => navigateTo('MAIN_SHOP', { shopTab: 'diamonds' })}
            className={cn(!compact && 'min-w-0 flex-auto md:flex-none')}
          />
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Mehr"
              className={cn(
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-card/60 transition-colors hover:bg-card',
                !compact && '[grid-area:menu]',
                menuActive && 'bg-primary/20',
              )}
            >
              <DotsThreeVertical size={22} weight="bold" className="text-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            {menu.map((item) => (
              <DropdownMenuItem
                key={item.screen}
                onSelect={() => navigateTo(item.screen)}
                className={cn('h-11 gap-2', currentScreen === item.screen && 'bg-primary/20')}
              >
                <AssetImage src={item.icon} alt="" className="h-5 w-5" />
                <span>{item.label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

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

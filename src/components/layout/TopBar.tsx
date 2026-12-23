import React, { useId, useState, type CSSProperties } from 'react';
import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { XP_REWARDS } from '@/constants/game.constants';
import { getLevelProgress, getLevelUpDiamonds } from '@/lib/progression';
import { GameButton } from '@/components/game/GameButton';
import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants';
import type { GameScreen } from '@/types/navigation.types';
import { AVATAR_ASSETS } from '@/constants/avatar.constants';
import { MORE_MENU_DESTINATIONS, NAV_DESTINATIONS } from '@/constants/navigation.constants';
import { cn, formatHudNumber } from '@/lib/utils';
import { ArrowLeft, Star, Lightning, Trophy, DotsThreeVertical } from '@phosphor-icons/react';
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
                <Badge variant="secondary" className="text-xs">+{XP_REWARDS.SPIN} XP</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Jeder Gewinn</span>
                <Badge variant="secondary" className="text-xs">+{XP_REWARDS.WIN} XP</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Upgrade-Kauf</span>
                <Badge variant="secondary" className="text-xs">+{XP_REWARDS.UPGRADE} XP</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Erfolg</span>
                <Badge variant="secondary" className="text-xs">+{XP_REWARDS.ACHIEVEMENT} XP</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Prestige</span>
                <Badge variant="secondary" className="text-xs">+{XP_REWARDS.PRESTIGE} XP</Badge>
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

/** Auf diesen Screens läuft das Bild unter der Kopfleiste durch. */
const SEE_THROUGH: readonly GameScreen[] = ['CITY_MAP', 'SLOT_MACHINE'];

/**
 * Kopfleiste in einer Zeile: Avatar mit XP-Ring (am Automaten der Weg zurück), Guthaben mit
 * Einkommen, Diamanten, "Mehr". Die Höhe kommt aus `--hud-h` (index.css), damit die Meldungen
 * (main.tsx) genau darunter beginnen.
 */
export const TopBar: React.FC = () => {
  const { gameState, currentCPS } = useGame();
  const { navigateTo, goBack, currentScreen } = useNavigation();
  const [levelDialogOpen, setLevelDialogOpen] = useState(false);
  const xpId = useId();
  const cpsId = useId();

  const slot = currentScreen === 'SLOT_MACHINE';
  const { xpIntoLevel, xpForNext, progress } = getLevelProgress(gameState.experience, gameState.level);
  const avatarSrc = AVATAR_ASSETS[gameState.avatarId ?? 'highRoller'] ?? AVATAR_ASSETS.highRoller;
  const menu = slot ? [...NAV_DESTINATIONS, ...MORE_MENU_DESTINATIONS] : MORE_MENU_DESTINATIONS;
  const menuActive = menu.some((item) => item.screen === currentScreen);

  return (
    <>
      <header
        data-hud={slot ? 'slot' : 'full'}
        className={cn('hud', SEE_THROUGH.includes(currentScreen) ? 'hud-clear' : 'hud-solid')}
      >
        {slot ? (
          <GameButton variant="ghost" size="icon" onClick={goBack} aria-label="Zurück" className="bg-surface-raised/85">
            <ArrowLeft size={20} weight="bold" aria-hidden="true" />
          </GameButton>
        ) : (
          /* Name "Level 9", der XP-Stand als Beschreibung; öffnet den Level-Dialog. */
          <button
            type="button"
            onClick={() => setLevelDialogOpen(true)}
            aria-label={`Level ${gameState.level}`}
            aria-describedby={xpId}
            className="hud-level"
            style={{ '--xp': `${progress * 100}%` } as CSSProperties}
          >
            <AssetImage src={avatarSrc} alt="" className="hud-avatar" />
            <span aria-hidden className="hud-level-badge">
              {gameState.level}
            </span>
            <span id={xpId} hidden>
              {formatHudNumber(xpIntoLevel)} von {formatHudNumber(xpForNext)} XP
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => navigateTo('UPGRADES_LAB')}
          aria-describedby={cpsId}
          className="hud-balance"
        >
          <span className="hud-coins">
            <AssetImage src={CURRENCY_ICON_ASSETS.coins} alt="" className="hud-coin" />
            {formatHudNumber(gameState.coins)}
            <span className="sr-only"> Coins</span>
          </span>
          <span id={cpsId} aria-hidden className="hud-income">
            +{formatHudNumber(currentCPS)} pro Sekunde
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigateTo('PRESTIGE_LOUNGE')}
          aria-label={`${formatHudNumber(gameState.prestigePoints)} Prestige-Punkte`}
          className="hud-chip hidden min-[440px]:flex"
        >
          <AssetImage src={CURRENCY_ICON_ASSETS.prestigePoints} alt="" />
          {formatHudNumber(gameState.prestigePoints)}
        </button>
        <button
          type="button"
          onClick={() => navigateTo('MAIN_SHOP', { shopTab: 'diamonds' })}
          aria-label={`${formatHudNumber(gameState.diamonds)} Diamanten`}
          className="hud-chip flex"
        >
          <AssetImage src={CURRENCY_ICON_ASSETS.diamonds} alt="" />
          {formatHudNumber(gameState.diamonds)}
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Mehr" className={cn('hud-more', menuActive && 'bg-muted')}>
              <DotsThreeVertical size={24} weight="bold" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-52">
            {menu.map((item) => (
              <DropdownMenuItem
                key={item.screen}
                onSelect={() => navigateTo(item.screen)}
                className={cn('h-12 gap-3 text-base', currentScreen === item.screen && 'bg-muted')}
              >
                <AssetImage src={item.icon} alt="" className="h-6 w-6 object-contain" />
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

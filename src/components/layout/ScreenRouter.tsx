import React from 'react';
import { useNavigation } from '@/contexts/NavigationContext';
import { useGame } from '@/contexts/GameContext';
import { SlotCasinoScreen } from '@/features/slot-machine/SlotCasinoScreen';
import { CasinoCityMapScreen } from '@/features/map/CasinoCityMapScreen';
import { WorkersPanel } from '@/features/workers/WorkersPanel';
import { UpgradesPanel } from '@/features/upgrades/UpgradesPanel';
import { PrestigeDialog } from '@/components/PrestigeDialog';
import { DailyChallengeScreen } from '@/features/challenges/DailyChallengeScreen';
import { BackButton } from '@/components/ui/BackButton';
import { lazyScreen } from './lazyScreen';
import { formatNumber, formatDecimal } from '@/lib/utils';

// Nebenscreens laden erst beim ersten Öffnen.
const MainShopScreen = lazyScreen(() => import('@/features/shop/MainShopScreen').then((m) => m.MainShopScreen));
const SettingsScreen = lazyScreen(() => import('@/features/settings/SettingsScreen').then((m) => m.SettingsScreen));
const AvatarWardrobeScreen = lazyScreen(() =>
  import('@/features/avatar/AvatarWardrobeScreen').then((m) => m.AvatarWardrobeScreen),
);
const SocialHubScreen = lazyScreen(() => import('@/features/social/SocialHubScreen').then((m) => m.SocialHubScreen));
const AchievementsScreen = lazyScreen(() =>
  import('@/features/achievements/AchievementsScreen').then((m) => m.AchievementsScreen),
);
const Statistics = lazyScreen(() => import('@/components/Statistics').then((m) => m.Statistics));

/** Gemeinsamer Scroll-Container für die einfachen Panel-Screens. */
const ScreenScroll: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="h-full overflow-y-auto overscroll-contain p-4 pb-24">{children}</div>
);

const WorkersScreenWrapper = () => {
  const { gameState, hireWorker, upgradeWorker, currentCPS, baseCPS, prestigeMultiplier } = useGame();

  return (
    <ScreenScroll>
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between gap-3 mb-4">
          <BackButton />
          <div className="text-right">
            <span className="text-sm text-slate-400">Coins pro Sekunde </span>
            <span className="text-lg font-bold text-yellow-400">{formatNumber(currentCPS)}/s</span>
            <p className="text-[11px] text-slate-500">
              Basis {formatNumber(baseCPS)}/s · Prestige ×{formatDecimal(prestigeMultiplier, 2)}
            </p>
          </div>
        </div>
        <WorkersPanel
          gameState={gameState}
          onHire={hireWorker}
          onUpgrade={upgradeWorker}
        />
      </div>
    </ScreenScroll>
  );
};

const UpgradesScreenWrapper = () => {
  const { gameState, buyUpgrade } = useGame();

  return (
    <ScreenScroll>
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between gap-3 mb-4">
          <BackButton />
          <span className="text-sm text-slate-400">
            Guthaben <span className="font-bold text-yellow-400">{formatNumber(gameState.coins)}</span>
          </span>
        </div>
        <UpgradesPanel gameState={gameState} onUpgrade={buyUpgrade} />
      </div>
    </ScreenScroll>
  );
};

const PrestigeScreenWrapper = () => {
  const { gameState, handlePrestige, canPrestige } = useGame();
  const { goBack } = useNavigation();

  const onConfirm = () => {
    if (handlePrestige()) goBack();
  };

  return (
    <div className="p-4 flex items-center justify-center h-full overflow-y-auto">
      <h1 className="sr-only">VIP Lounge</h1>
      <PrestigeDialog
        open
        onOpenChange={goBack}
        currentPrestigePoints={gameState.prestigePoints ?? 0}
        totalEarnings={gameState.totalEarnings ?? 0}
        currentCoins={gameState.coins ?? 0}
        level={gameState.level ?? 1}
        canPrestige={canPrestige}
        onConfirm={onConfirm}
      />
    </div>
  );
};

export const ScreenRouter: React.FC = () => {
  const { currentScreen } = useNavigation();

  switch (currentScreen) {
    case 'LOADING':
      return <div className='flex items-center justify-center h-full text-gold-400'>Casino wird geladen ...</div>;
    case 'CITY_MAP':
      // Auf breiten Screens steht die 9:16-Karte als Säule in der Mitte. Der
      // Schein dahinter lässt die freien Seiten wie beabsichtigt wirken statt
      // wie abgeschnittener Hintergrund.
      return (
        <div
          className="h-full flex items-center justify-center overflow-hidden"
          style={{
            background:
              'radial-gradient(ellipse 60% 55% at 50% 45%, rgba(76, 29, 149, 0.35) 0%, rgba(20, 8, 48, 0.5) 45%, rgba(4, 1, 12, 0.9) 100%)',
          }}
        >
          <CasinoCityMapScreen />
        </div>
      );
    case 'SLOT_MACHINE':
      return <SlotCasinoScreen />;
    case 'WORKERS_HQ':
      return <WorkersScreenWrapper />;
    case 'UPGRADES_LAB':
      return <UpgradesScreenWrapper />;
    case 'PRESTIGE_LOUNGE':
      return <PrestigeScreenWrapper />;
    case 'MAIN_SHOP':
      return <MainShopScreen />;
    case 'SETTINGS':
      return <SettingsScreen />;
    case 'AVATAR_WARDROBE':
      return <AvatarWardrobeScreen />;
    case 'SOCIAL_HUB':
      return <SocialHubScreen />;
    case 'ACHIEVEMENTS':
      return <AchievementsScreen />;
    case 'DAILY_CHALLENGES':
      return <DailyChallengeScreen />;
    case 'STATISTICS':
      return <Statistics />;
    default:
      return <div className='text-white'>Bildschirm nicht gefunden: {currentScreen}</div>;
  }
};

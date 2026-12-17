import React from 'react';
import { useNavigation } from '@/contexts/NavigationContext';
import { useGame } from '@/contexts/GameContext';
import { SlotCasinoScreen } from '@/features/slot-machine/SlotCasinoScreen';
import { CasinoCityMapScreen } from '@/features/map/CasinoCityMapScreen';
import { WorkersPanel } from '@/features/workers/WorkersPanel';
import { UpgradesPanel } from '@/features/upgrades/UpgradesPanel';
import { PrestigeDialog } from '@/components/PrestigeDialog';
import { DailyChallengeScreen } from '@/features/challenges/DailyChallengeScreen';
import { ScreenHeader, ScreenShell } from '@/components/game/ScreenShell';
import { CurrencyPill } from '@/components/game/CurrencyPill';
import { AssetImage } from '@/components/ui/asset-image';
import { UI_ICON_ASSETS } from '@/constants/ui.constants';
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

const WorkersScreenWrapper = () => {
  const { gameState, hireWorker, upgradeWorker, currentCPS, baseCPS, prestigeMultiplier } = useGame();

  return (
    <ScreenShell>
      <ScreenHeader
        title="Casino-Personal"
        subtitle={
          <>
            <span className="font-bold text-coin-400">{formatNumber(currentCPS)}/s</span> · Basis{' '}
            {formatNumber(baseCPS)}/s · Prestige ×{formatDecimal(prestigeMultiplier, 2)}
          </>
        }
      />
      <WorkersPanel gameState={gameState} onHire={hireWorker} onUpgrade={upgradeWorker} />
    </ScreenShell>
  );
};

const UpgradesScreenWrapper = () => {
  const { gameState, buyUpgrade } = useGame();

  return (
    <ScreenShell>
      <ScreenHeader
        title="Upgrades"
        icon={<AssetImage src={UI_ICON_ASSETS.upgradeMenu} alt="" className="w-6 h-6 object-contain" />}
        action={<CurrencyPill currency="coins" value={gameState.coins} />}
      />
      <UpgradesPanel gameState={gameState} onUpgrade={buyUpgrade} />
    </ScreenShell>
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
              'var(--gradient-map-frame)',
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
      return <div className='text-snow'>Bildschirm nicht gefunden: {currentScreen}</div>;
  }
};

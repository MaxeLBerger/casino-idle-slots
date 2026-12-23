import React from 'react';
import { useNavigation } from '@/contexts/NavigationContext';
import { useGame } from '@/contexts/GameContext';
import { SlotCasinoScreen } from '@/features/slot-machine/SlotCasinoScreen';
import { CasinoCityMapScreen } from '@/features/map/CasinoCityMapScreen';
import { WorkersPanel } from '@/features/workers/WorkersPanel';
import { UpgradesPanel } from '@/features/upgrades/UpgradesPanel';
import { PrestigeScreen } from '@/features/prestige/PrestigeScreen';
import { DailyChallengeScreen } from '@/features/challenges/DailyChallengeScreen';
import { ScenePage } from '@/components/game/ScenePage';
import { lazyScreen } from './lazyScreen';
import { formatHudNumber } from '@/lib/utils';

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
  const { gameState, hireWorker, upgradeWorker, currentCPS } = useGame();

  return (
    <ScenePage flush scene="staff" title="Personal" note={`Dein Casino verdient ${formatHudNumber(currentCPS)} / Sek.`}>
      <WorkersPanel gameState={gameState} onHire={hireWorker} onUpgrade={upgradeWorker} />
    </ScenePage>
  );
};

const UpgradesScreenWrapper = () => {
  const { gameState, buyUpgrade } = useGame();

  return (
    <ScenePage flush scene="workshop" title="Ausbau" note="Verbesserungen für diesen Lauf">
      <UpgradesPanel gameState={gameState} onUpgrade={buyUpgrade} />
    </ScenePage>
  );
};

export const ScreenRouter: React.FC = () => {
  const { currentScreen } = useNavigation();

  switch (currentScreen) {
    case 'LOADING':
      return <div className='flex items-center justify-center h-full text-gold-400'>Casino wird geladen ...</div>;
    case 'CITY_MAP':
      // Die Karte füllt die ganze Fläche selbst (Himmel und Boden), auch auf breiten Screens.
      return <CasinoCityMapScreen />;
    case 'SLOT_MACHINE':
      return <SlotCasinoScreen />;
    case 'WORKERS_HQ':
      return <WorkersScreenWrapper />;
    case 'UPGRADES_LAB':
      return <UpgradesScreenWrapper />;
    case 'PRESTIGE_LOUNGE':
      return <PrestigeScreen />;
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

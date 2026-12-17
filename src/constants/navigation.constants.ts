import { UI_ICON_ASSETS } from '@/constants/ui.constants';
import type { GameScreen } from '@/types/navigation.types';

interface NavDestination {
  /** Name im Menü "Mehr". */
  label: string;
  /** Kurzer Name in der Leiste unten. */
  short: string;
  icon: string;
  screen: GameScreen;
}

/** Ziele der Leiste unten (Mockup A). Fehlt die Leiste (Automat), stehen sie im Menü "Mehr". */
export const NAV_DESTINATIONS: readonly NavDestination[] = [
  { label: 'Stadtkarte', short: 'Karte', icon: UI_ICON_ASSETS.map, screen: 'CITY_MAP' },
  { label: 'Personal', short: 'Personal', icon: UI_ICON_ASSETS.workers, screen: 'WORKERS_HQ' },
  { label: 'Upgrades', short: 'Upgrades', icon: UI_ICON_ASSETS.upgradeMenu, screen: 'UPGRADES_LAB' },
  { label: 'Shop', short: 'Shop', icon: UI_ICON_ASSETS.shop, screen: 'MAIN_SHOP' },
  { label: 'VIP Lounge', short: 'Lounge', icon: UI_ICON_ASSETS.prestigeNav, screen: 'PRESTIGE_LOUNGE' },
];

/** Seltener gebrauchte Ziele, immer im Menü "Mehr" der Kopfleiste. */
export const MORE_MENU_DESTINATIONS: readonly Omit<NavDestination, 'short'>[] = [
  { label: 'Erfolge', icon: UI_ICON_ASSETS.prestige, screen: 'ACHIEVEMENTS' },
  { label: 'Statistik', icon: UI_ICON_ASSETS.stats, screen: 'STATISTICS' },
  { label: 'Einstellungen', icon: UI_ICON_ASSETS.settings, screen: 'SETTINGS' },
];

import { ActionUiId, UiIconId } from '@/types';
import type { UpgradeId } from '@/types/game.types';

export const UI_ICON_ASSETS: Record<UiIconId, string> = {
  map: '/assets/ui_items/ui_map.webp',
  shop: '/assets/ui_items/ui_shop.webp',
  stats: '/assets/ui_items/ui_stats.webp',
  workers: '/assets/ui_items/ui_workers.webp',
  prestige: '/assets/ui_items/ui_prestige.webp',
  prestigeNav: '/assets/ui_items/ui_prestige_nav.webp',
  settings: '/assets/ui_items/ui_settings.webp',
  soundOn: '/assets/ui_items/ui_sound_on.webp',
  soundOff: '/assets/ui_items/ui_sound_off.webp',
  notification: '/assets/ui_items/ui_notification.webp',
  inventory: '/assets/ui_items/ui_inventory.webp',
  upgradeMenu: '/assets/ui_items/ui_upgrade_menu.webp',
  info: '/assets/ui_items/ui_info.webp',
  lockOverlay: '/assets/ui_items/ui_lock_overlay.webp',
  event: '/assets/ui_items/ui_event.webp',
  hostElegant: '/assets/ui_items/ui_host_elegant.webp',
};

// Action UI Assets: Spin-Button, Auto-Spin-Toggle, Tooltip-Panel, Notification-Toast, Loading-Spinner

export const ACTION_UI_ASSETS: Record<ActionUiId, string> = {
  spinButton: '/assets/actions/action_spin_button.webp',
  autoSpinToggle: '/assets/actions/action_autospintoggle.webp',
  tooltipPanel: '/assets/actions/action_tooltip_panel.webp',
  notificationToast: '/assets/actions/action_notification_toast.webp',
  loadingSpinner: '/assets/actions/action_loading_spinner.webp',
  toggleOn: '/assets/actions/action_toggle_on.webp',
};

// Category Icons for Achievements and Leaderboard (reusing existing assets)
export const CATEGORY_ICON_ASSETS = {
  spins: '/assets/actions/action_spin_button.webp',
  wins: '/assets/slots/jackpot.webp',
  earnings: '/assets/ui_items/ui_upgrade_coin_multiplier.webp',
  upgrades: '/assets/ui_items/ui_upgrade_menu.webp',
  prestige: '/assets/ui_items/ui_prestige.webp',
  special: '/assets/ui_items/ui_event.webp',
  level: '/assets/ui_items/ui_stats.webp',
  diamonds: '/assets/ui_items/ui_diamond.webp',
  totalSpins: '/assets/actions/action_spin_button.webp',
  biggestWin: '/assets/slots/jackpot.webp',
  totalEarnings: '/assets/ui_items/ui_coin.webp',
  prestigePoints: '/assets/ui_items/ui_prestige.webp',
  coins: '/assets/ui_items/ui_coin.webp',
} as const;

// Challenge Icons for Daily Challenges (reusing existing assets)
export const CHALLENGE_ICON_ASSETS = {
  spinFrenzy: '/assets/ui_items/ui_upgrade_reel_speed_level_1.webp',
  winStreak: '/assets/slots/jackpot.webp',
  coinCollector: '/assets/ui_items/ui_upgrade_coin_multiplier.webp',
  bigWin: '/assets/ui_items/ui_upgrade_jackpot_chance.webp',
  spinMaster: '/assets/ui_items/ui_upgrade_reel_speed_level_2.webp',
  luckyDay: '/assets/slots/scatter_galaxy_chip.webp',
  fortuneSeeker: '/assets/slots/bonus_vault_door.webp',
} as const;

// Upgrade-specific icons (already exist, now properly mapped)
export const UPGRADE_ICON_ASSETS = {
  coinMultiplier: '/assets/ui_items/ui_upgrade_coin_multiplier.webp',
  featureFrequency: '/assets/ui_items/ui_upgrade_feature_frequency.webp',
  jackpotChance: '/assets/ui_items/ui_upgrade_jackpot_chance.webp',
  offlineEarnings: '/assets/ui_items/ui_upgrade_offline_earnings.webp',
  reelSpeedLevel1: '/assets/ui_items/ui_upgrade_reel_speed_level_1.webp',
  reelSpeedLevel2: '/assets/ui_items/ui_upgrade_reel_speed_level_2.webp',
  workerEfficiency: '/assets/ui_items/ui_upgrade_worker_efficiency.webp',
} as const;

/** Symbol jeder Ausbaustufe im Screen "Ausbau". */
export const UPGRADE_ICONS: Record<UpgradeId, string> = {
  idleIncome: UPGRADE_ICON_ASSETS.coinMultiplier,
  workerEfficiency: UPGRADE_ICON_ASSETS.workerEfficiency,
  spinPower: UPGRADE_ICON_ASSETS.featureFrequency,
  luckyCharm: UPGRADE_ICON_ASSETS.jackpotChance,
  offlineEarnings: UPGRADE_ICON_ASSETS.offlineEarnings,
  reelSpeed: UPGRADE_ICON_ASSETS.reelSpeedLevel1,
};

import { ActionUiId, UiIconId } from '@/types';

export const UI_ICON_ASSETS: Record<UiIconId, string> = {
  map: '/assets/ui_items/ui_map.png',
  shop: '/assets/ui_items/ui_shop.png',
  stats: '/assets/ui_items/ui_stats.png',
  workers: '/assets/ui_items/ui_workers.png',
  prestige: '/assets/ui_items/ui_prestige.png',
  prestigeNav: '/assets/ui_items/ui_prestige_nav.png',
  settings: '/assets/ui_items/ui_settings.png',
  soundOn: '/assets/ui_items/ui_sound_on.png',
  soundOff: '/assets/ui_items/ui_sound_off.png',
  notification: '/assets/ui_items/ui_notification.png',
  inventory: '/assets/ui_items/ui_inventory.png',
  upgradeMenu: '/assets/ui_items/ui_upgrade_menu.png',
  info: '/assets/ui_items/ui_info.png',
  lockOverlay: '/assets/ui_items/ui_lock_overlay.png',
  event: '/assets/ui_items/ui_event.png',
  hostElegant: '/assets/ui_items/ui_host_elegant.png',
};

// Action UI Assets: Spin-Button, Auto-Spin-Toggle, Tooltip-Panel, Notification-Toast, Loading-Spinner

export const ACTION_UI_ASSETS: Record<ActionUiId, string> = {
  spinButton: '/assets/actions/action_spin_button.png',
  autoSpinToggle: '/assets/actions/action_autospintoggle.png',
  tooltipPanel: '/assets/actions/action_tooltip_panel.png',
  notificationToast: '/assets/actions/action_notification_toast.png',
  loadingSpinner: '/assets/actions/action_loading_spinner.png',
  toggleOn: '/assets/actions/action_toggle_on.png',
};

// Category Icons for Achievements and Leaderboard (reusing existing assets)
export const CATEGORY_ICON_ASSETS = {
  spins: '/assets/actions/action_spin_button.png',
  wins: '/assets/slots/jackpot.png',
  earnings: '/assets/ui_items/ui_upgrade_coin_multiplier.png',
  upgrades: '/assets/ui_items/ui_upgrade_menu.png',
  prestige: '/assets/ui_items/ui_prestige.png',
  special: '/assets/ui_items/ui_event.png',
  level: '/assets/ui_items/ui_stats.png',
  diamonds: '/assets/ui_items/ui_diamond.png',
  totalSpins: '/assets/actions/action_spin_button.png',
  biggestWin: '/assets/slots/jackpot.png',
  totalEarnings: '/assets/ui_items/ui_coin.png',
  prestigePoints: '/assets/ui_items/ui_prestige.png',
  coins: '/assets/ui_items/ui_coin.png',
} as const;

// Challenge Icons for Daily Challenges (reusing existing assets)
export const CHALLENGE_ICON_ASSETS = {
  spinFrenzy: '/assets/ui_items/ui_upgrade_reel_speed_level_1.png',
  winStreak: '/assets/slots/jackpot.png',
  coinCollector: '/assets/ui_items/ui_upgrade_coin_multiplier.png',
  bigWin: '/assets/ui_items/ui_upgrade_jackpot_chance.png',
  spinMaster: '/assets/ui_items/ui_upgrade_reel_speed_level_2.png',
  luckyDay: '/assets/slots/scatter_galaxy_chip.png',
  fortuneSeeker: '/assets/slots/bonus_vault_door.png',
} as const;

// Upgrade-specific icons (already exist, now properly mapped)
export const UPGRADE_ICON_ASSETS = {
  coinMultiplier: '/assets/ui_items/ui_upgrade_coin_multiplier.png',
  featureFrequency: '/assets/ui_items/ui_upgrade_feature_frequency.png',
  jackpotChance: '/assets/ui_items/ui_upgrade_jackpot_chance.png',
  offlineEarnings: '/assets/ui_items/ui_upgrade_offline_earnings.png',
  reelSpeedLevel1: '/assets/ui_items/ui_upgrade_reel_speed_level_1.png',
  reelSpeedLevel2: '/assets/ui_items/ui_upgrade_reel_speed_level_2.png',
  workerEfficiency: '/assets/ui_items/ui_upgrade_worker_efficiency.png',
} as const;

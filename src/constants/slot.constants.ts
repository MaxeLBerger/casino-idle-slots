/**
 * Slot Machine Constants
 * Konfigurationen für Slot-Maschinen und Symbole
 */

import { SlotMachineConfig } from '@/types';
import { SLOT_SYMBOL_ASSETS } from './asset.constants';

// ============================================================================
// SYMBOL SETS
// ============================================================================

// Hinweis: SYMBOL_SETS enthalten die logischen Symbol-Keys, nicht die Emojis.
// Die tatsächlichen PNGs werden über assetBasePath + "key.png" geladen.

export const SYMBOL_SETS = [
  // Classic Lounge (Tier 1)
  ['cherry', 'bell', 'seven', 'bar'],
  // Sapphire Room (Tier 2)
  ['gem', 'ice7', 'star', 'cocktail'],
  // Emerald Suite (Tier 3) – Platzhalter, Assets folgen
  ['cash_stack', 'gold_watch', 'yacht', 'emerald_ring'],
  // Royal Palace (Tier 4) – Platzhalter
  ['crown', 'scepter', 'throne', 'faberge_egg'],
  // Celestial Deck (Tier 5) – Platzhalter
  ['planet', 'atom', 'robot', 'infinity'],
] as const;

// Mapping von logischen Symbol-Keys zu konkreten PNG-Dateinamen pro Maschine.
// So können wir flexible Keys behalten und trotzdem exakt auf die generierten
// Assets in /public/assets/slots/* zeigen.

export const SYMBOL_ASSET_MAP = SLOT_SYMBOL_ASSETS;

// ============================================================================
// SPECIAL SYMBOLS
// ============================================================================

// Jackpot-Symbole basieren auf den logischen Keys. Für Classic/Sapphire
// können wir hier später wichtige High-Tier-Symbole hinterlegen.

export const JACKPOT_SYMBOLS = ['seven', 'bar', 'gem', 'ice7', 'dragon'] as const;
export const ULTRA_JACKPOT_SYMBOLS = ['infinity', 'robot', 'planet'] as const;

// ============================================================================
// SLOT MACHINE CONFIGURATIONS
// ============================================================================

export const SLOT_MACHINE_CONFIGS: SlotMachineConfig[] = [
  { 
    name: 'Classic', 
    tier: 'classic',
    rows: 1, 
    reels: 3, 
    prestigeCost: 0, 
    symbols: SYMBOL_SETS[0] as unknown as string[],
    assetBasePath: '/assets/slots/classic_1',
    backgroundImage: 'classic_background.webp',
    idleMultiplier: 1,
    idleBoostPerMinute: 150,
    betOptions: [10, 25, 50, 100],
    features: { scatter: true, bonus: true, jackpot: true },
    // Verified exact RTP: 93.76% (12.25% full-match hit rate)
    payoutProfile: {
      rtpTarget: 0.94,
      verifiedRtp: 0.9376,
      volatility: 'low',
      jackpotChance: 0.00078,
      ultraJackpotChance: 0.00011,
      jackpotMultiplier: 180,
      ultraJackpotMultiplier: 420,
      consolationMultiplier: 0.2,
      symbolWeights: {
        cherry: 45,
        bell: 30,
        seven: 15,
        bar: 10,
      },
      paytable: {
        cherry: { 3: 4.3 },
        bell: { 3: 6.5 },
        seven: { 3: 13 },
        bar: { 3: 19 },
      },
    },
    animationProfile: {
      spinDurationMs: 1100,
      reelLagMs: 220,
      celebrationDurationMs: 1600,
    },
  },
  { 
    name: 'Sapphire Room', 
    tier: 'sapphire',
    rows: 2, 
    reels: 3, 
    prestigeCost: 5, 
    symbols: SYMBOL_SETS[1] as unknown as string[],
    assetBasePath: '/assets/slots/sapphire_2',
    backgroundImage: 'sapphire_background.webp',
    betOptions: [50, 100, 250, 500],
    features: { scatter: true, bonus: true, jackpot: true },
    idleMultiplier: 2,
    idleBoostPerMinute: 300,
    // Verified exact RTP: 95.06% (7.77% full-match hit rate)
    payoutProfile: {
      rtpTarget: 0.952,
      verifiedRtp: 0.9506,
      volatility: 'medium',
      jackpotChance: 0.00065,
      ultraJackpotChance: 0.000092,
      jackpotMultiplier: 220,
      ultraJackpotMultiplier: 520,
      consolationMultiplier: 0.2,
      symbolWeights: {
        gem: 35,
        ice7: 20,
        star: 28,
        cocktail: 17,
      },
      paytable: {
        gem: { 3: 6.8 },
        ice7: { 3: 12 },
        star: { 3: 8.6 },
        cocktail: { 3: 14 },
      },
    },
    animationProfile: {
      spinDurationMs: 1300,
      reelLagMs: 240,
      celebrationDurationMs: 1700,
    },
  },
  { 
    name: 'Emerald Suite', 
    tier: 'emerald',
    rows: 3, 
    reels: 3, 
    prestigeCost: 10, 
    symbols: SYMBOL_SETS[2] as unknown as string[],
    assetBasePath: '/assets/slots/emerald_3',
    backgroundImage: 'emerald_background.webp',
    betOptions: [250, 500, 750, 1000],
    features: { scatter: true, bonus: true, jackpot: true },
    idleMultiplier: 3,
    idleBoostPerMinute: 450,
    // Verified exact RTP: 95.65% (7.06% full-match hit rate)
    payoutProfile: {
      rtpTarget: 0.955,
      verifiedRtp: 0.9565,
      volatility: 'medium',
      jackpotChance: 0.00055,
      ultraJackpotChance: 0.000077,
      jackpotMultiplier: 260,
      ultraJackpotMultiplier: 620,
      consolationMultiplier: 0.2,
      symbolWeights: {
        cash_stack: 33,
        gold_watch: 25,
        yacht: 23,
        emerald_ring: 19,
      },
      paytable: {
        cash_stack: { 3: 7.6 },
        gold_watch: { 3: 10 },
        yacht: { 3: 11 },
        emerald_ring: { 3: 13 },
      },
    },
    animationProfile: {
      spinDurationMs: 1450,
      reelLagMs: 260,
      celebrationDurationMs: 1850,
    },
  },
  { 
    name: 'Royal Palace', 
    tier: 'royal',
    rows: 3, 
    reels: 4, 
    prestigeCost: 15, 
    symbols: SYMBOL_SETS[3] as unknown as string[],
    assetBasePath: '/assets/slots/royal_4',
    backgroundImage: 'royal_background.webp',
    betOptions: [500, 1000, 2500, 5000],
    features: { scatter: true, bonus: true, jackpot: true },
    idleMultiplier: 4,
    idleBoostPerMinute: 650,
    // Verified exact RTP: 96.06% (1.96% full-match hit rate)
    payoutProfile: {
      rtpTarget: 0.962,
      verifiedRtp: 0.9606,
      volatility: 'high',
      jackpotChance: 0.00045,
      ultraJackpotChance: 0.000065,
      jackpotMultiplier: 320,
      ultraJackpotMultiplier: 740,
      consolationMultiplier: 0.2,
      symbolWeights: {
        crown: 32,
        scepter: 27,
        throne: 23,
        faberge_egg: 18,
      },
      paytable: {
        crown: { 4: 28 },
        scepter: { 4: 33 },
        throne: { 4: 39 },
        faberge_egg: { 4: 50 },
      },
    },
    animationProfile: {
      spinDurationMs: 1600,
      reelLagMs: 280,
      celebrationDurationMs: 2000,
    },
  },
  { 
    name: 'Celestial Deck', 
    tier: 'celestial',
    rows: 4, 
    reels: 5, 
    prestigeCost: 20, 
    symbols: SYMBOL_SETS[4] as unknown as string[],
    assetBasePath: '/assets/slots/celestial_5',
    backgroundImage: 'celestial_background.webp',
    betOptions: [1000, 2500, 5000, 10000],
    features: { scatter: true, bonus: true, jackpot: true },
    idleMultiplier: 5,
    idleBoostPerMinute: 900,
    // Verified exact RTP: 96.66% (0.61% full-match hit rate)
    payoutProfile: {
      rtpTarget: 0.968,
      verifiedRtp: 0.9666,
      volatility: 'high',
      jackpotChance: 0.00038,
      ultraJackpotChance: 0.000055,
      jackpotMultiplier: 380,
      ultraJackpotMultiplier: 880,
      consolationMultiplier: 0.2,
      symbolWeights: {
        planet: 33,
        atom: 27,
        robot: 22,
        infinity: 18,
      },
      paytable: {
        planet: { 5: 94 },
        atom: { 5: 115 },
        robot: { 5: 140 },
        infinity: { 5: 175 },
      },
    },
    animationProfile: {
      spinDurationMs: 1750,
      reelLagMs: 300,
      celebrationDurationMs: 2200,
    },
  },
  // Event / Dragon slot
  {
    name: 'Golden Dragon',
    tier: 'dragonEvent',
    rows: 3,
    reels: 5,
    prestigeCost: 50,
    symbols: ['dragon', 'coin', 'lantern', 'firecracker'] as string[],
    assetBasePath: '/assets/slots/event_dragon_6',
    backgroundImage: 'dragon_background.webp',
    betOptions: [5000, 10000, 25000],
    features: { scatter: true, bonus: true, jackpot: true },
    idleMultiplier: 6,
    idleBoostPerMinute: 1200,
    // Verified exact RTP: 98.72% (0.75% full-match hit rate)
    payoutProfile: {
      rtpTarget: 0.985,
      verifiedRtp: 0.9872,
      volatility: 'extreme',
      jackpotChance: 0.00028,
      ultraJackpotChance: 0.000039,
      jackpotMultiplier: 520,
      ultraJackpotMultiplier: 1250,
      consolationMultiplier: 0.2,
      symbolWeights: {
        dragon: 12,
        coin: 34,
        lantern: 28,
        firecracker: 26,
      },
      paytable: {
        dragon: { 5: 225 },
        coin: { 5: 80 },
        lantern: { 5: 97 },
        firecracker: { 5: 105 },
      },
    },
    animationProfile: {
      spinDurationMs: 1900,
      reelLagMs: 320,
      celebrationDurationMs: 2500,
    },
  },
];

// ============================================================================
// SPIN CONFIGURATION
// ============================================================================

export const SPIN_TIMING = {
  REEL_SPIN_INTERVAL: 100,
  BASE_STOP_TIME: 1500,
  REEL_STOP_DELAY: 500,
} as const;

// ============================================================================
// WIN TIERS
// ============================================================================

export const WIN_TIER_THRESHOLDS = {
  SMALL: 5,
  BIG: 20,
  MEGA: 50,
  JACKPOT: 100,
  ULTRA: 200,
} as const;

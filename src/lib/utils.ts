import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

import { WIN_TIER_THRESHOLDS } from '@/constants/slot.constants'
import type { WinTier } from '@/types'

// Eigene Tokens aus styles/theme.css kennt tailwind-merge nicht: ohne diese Liste hielte es
// z. B. `text-2xs` für eine Textfarbe und würfe es neben `text-gold-300` weg.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['1xs', '2xs', '3xs', '4xs', '5xs'],
      shadow: ['press', 'press-violet', 'press-down', 'glow-gold', 'dialog-deep', 'avatar-ring'],
      'drop-shadow': [
        'glow-snow',
        'glow-gold-lg',
        'glow-gold-md',
        'glow-gold-title',
        'glow-ink',
        'glow-label',
        'label',
        'building',
        'building-hover',
      ],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Format large numbers with suffixes (K, M, B, T) for HUD display
export const formatDecimal = (value: number, digits: number) => value.toFixed(digits).replace(".", ",")

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "0"

  const abs = Math.abs(value)
  if (abs >= 1_000_000_000_000) return `${formatDecimal(value / 1_000_000_000_000, 2)} Bio.`
  if (abs >= 1_000_000_000) return `${formatDecimal(value / 1_000_000_000, 2)} Mrd.`
  if (abs >= 1_000_000) return `${formatDecimal(value / 1_000_000, 2)} Mio.`
  if (abs >= 1_000) return `${formatDecimal(value / 1_000, 1)}K`
  return value.toLocaleString("de-DE", { maximumFractionDigits: 1 })
}

const HUD_UNITS = [
  [1_000_000_000_000, ' Bio.'],
  [1_000_000_000, ' Mrd.'],
  [1_000_000, ' Mio.'],
  [1_000, 'K'],
] as const

/**
 * Werte für die Kopfleiste: bis 99.999 voll ("59.740"), darüber höchstens drei Ziffern mit
 * Einheit ("987 Mio.", "1,23 Mio."). Abgerundet, damit nie mehr angezeigt wird, als da ist,
 * und die Breite begrenzt bleibt (höchstens neun Zeichen, siehe TopBar bei 320 px).
 */
export function formatHudNumber(value: number): string {
  if (!Number.isFinite(value)) return '0'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs < 100_000) {
    const shown = abs < 10 ? Math.floor(abs * 10 + 1e-9) / 10 : Math.floor(abs + 1e-9)
    return sign + shown.toLocaleString('de-DE', { maximumFractionDigits: 1 })
  }
  for (const [size, unit] of HUD_UNITS) {
    if (abs < size) continue
    const n = abs / size
    const digits = n >= 100 ? 0 : n >= 10 ? 1 : 2
    const factor = 10 ** digits
    return `${sign}${formatDecimal(Math.floor(n * factor + 1e-9) / factor, digits)}${unit}`
  }
  return sign + String(abs)
}

export function pickWeightedValue(
  weights: Record<string, number>,
  fallback?: string,
  random: () => number = Math.random,
) {
  const entries = Object.entries(weights).filter(([, weight]) => weight > 0)
  if (entries.length === 0) {
    return fallback ?? ''
  }
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0)
  if (total <= 0) {
    return fallback ?? entries[0]?.[0] ?? ''
  }
  let roll = random() * total
  for (const [value, weight] of entries) {
    roll -= weight
    if (roll <= 0) {
      return value
    }
  }
  return entries[entries.length - 1]?.[0] ?? ''
}

export function ratioToTier(multiplier?: number): WinTier | null {
  if (!multiplier || multiplier < WIN_TIER_THRESHOLDS.SMALL) {
    return null
  }
  if (multiplier >= WIN_TIER_THRESHOLDS.ULTRA) {
    return 'ultra'
  }
  if (multiplier >= WIN_TIER_THRESHOLDS.JACKPOT) {
    return 'jackpot'
  }
  if (multiplier >= WIN_TIER_THRESHOLDS.MEGA) {
    return 'mega'
  }
  if (multiplier >= WIN_TIER_THRESHOLDS.BIG) {
    return 'big'
  }
  return 'small'
}

/**
 * Gets the correct asset path that works in both development and production.
 * In production on GitHub Pages, assets are served from /casino-idle-slots/assets/...
 * In development, they're served from /assets/...
 * 
 * @param path - The asset path starting with /assets/ or just the filename
 * @returns The correctly prefixed asset path
 */
export function getAssetPath(path: string): string {
  // Bereits absolute URLs unverändert durchreichen
  if (/^[a-z]+:\/\//i.test(path) || path.startsWith('data:')) return path;

  // Remove leading slash if present for consistent handling
  const cleanPath = path.replace(/^\/+/, '');

  // In production, Vite sets import.meta.env.BASE_URL to '/casino-idle-slots/'
  // In development, it's '/'
  const base = import.meta.env.BASE_URL || '/';

  return `${base.endsWith('/') ? base : `${base}/`}${cleanPath}`;
}

/** Gewinne und Preise ausgeschrieben ("4.200"), erst ab einer Million gekürzt. */
export function formatAmount(num: number): string {
  return Math.abs(num) < 1_000_000 ? Math.floor(num).toLocaleString('de-DE') : formatHudNumber(num);
}

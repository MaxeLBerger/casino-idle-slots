/**
 * Map Geometry Helpers
 *
 * Reine Hilfsfunktionen für die Hotspot-Positionierung. Bewusst getrennt von
 * ResponsiveMapContainer.tsx: Komponenten- und Nicht-Komponenten-Exporte in
 * derselben Datei brechen React Fast Refresh.
 */

import type { HotspotPosition, HotspotSize } from './ResponsiveMapContainer';

/**
 * Calculate percentage position from pixel coordinates.
 * Use this to convert measurements from an image editor.
 *
 * @example
 * const pos = pixelsToPercent(540, 920, 1080, 1920);
 * // Returns { x: 50, y: 47.92 }
 */
export function pixelsToPercent(
  pixelX: number,
  pixelY: number,
  imageWidth: number,
  imageHeight: number
): HotspotPosition {
  return {
    x: (pixelX / imageWidth) * 100,
    y: (pixelY / imageHeight) * 100,
  };
}

/**
 * Calculate percentage size from pixel dimensions.
 *
 * @example
 * const size = pixelSizeToPercent(200, 150, 1080, 1920);
 * // Returns { width: 18.52, height: 7.81 }
 */
export function pixelSizeToPercent(
  pixelWidth: number,
  pixelHeight: number,
  imageWidth: number,
  imageHeight: number
): HotspotSize {
  return {
    width: (pixelWidth / imageWidth) * 100,
    height: (pixelHeight / imageHeight) * 100,
  };
}

// ============================================================================
// Accessibility Constants
// ============================================================================

/**
 * Minimum hotspot sizes for WCAG 2.2 compliance.
 * Based on 44x44px minimum touch targets on a 360x640 (9:16) viewport.
 */
export const MIN_HOTSPOT_SIZE = {
  /** Minimum width as percentage (~44px on 360px wide screen) */
  width: 12.5,
  /** Minimum height as percentage (~44px on 640px tall screen) */
  height: 7,
} as const;

/**
 * Map Components Export
 * 
 * This module provides components for the responsive casino city map.
 */

// Core container component
export {
  ResponsiveMapContainer,
  MapHotspot,
  HotspotBadge,
  HotspotGlow,
  type HotspotPosition,
  type HotspotSize,
  type Hotspot,
  type ResponsiveMapContainerProps,
  type MapHotspotProps,
} from './ResponsiveMapContainer';

// Reine Hilfsfunktionen — getrennt gehalten, damit Fast Refresh funktioniert.
export { pixelsToPercent, pixelSizeToPercent, MIN_HOTSPOT_SIZE } from './geometry';

/**
 * ResponsiveMapContainer
 * 
 * A production-ready component for displaying a background image with
 * perfectly-aligned clickable hotspots at ANY screen size.
 * 
 * Key principles:
 * 1. Container maintains fixed aspect ratio (9:16) matching the background image
 * 2. Background fills container exactly (no cropping, no letterboxing)
 * 3. Hotspots use percentage positioning relative to the fixed-ratio container
 * 
 * This guarantees hotspots align perfectly because:
 * - Container aspect ratio = Image aspect ratio (always)
 * - Percentage X% in container = same visual position on image (always)
 */

import { ReactNode, forwardRef } from 'react';
import { cn } from '@/lib/utils';

// ============================================================================
// Types
// ============================================================================

export interface HotspotPosition {
  /** X position as percentage (0-100) from left edge */
  x: number;
  /** Y position as percentage (0-100) from top edge */
  y: number;
}

export interface HotspotSize {
  /** Width as percentage (0-100) of container width */
  width: number;
  /** Height as percentage (0-100) of container height */
  height: number;
}

export interface Hotspot {
  id: string;
  /** Center position of the hotspot */
  position: HotspotPosition;
  /** Size of the clickable area */
  size: HotspotSize;
  /** Z-index layer (higher = on top). Defaults to y-position for natural stacking */
  zIndex?: number;
}

export interface ResponsiveMapContainerProps {
  /** Path to background image */
  backgroundSrc: string;
  /** Aspect ratio as "width/height" (e.g., "9/16" for portrait mobile) */
  aspectRatio?: string;
  /** Alt text for background image */
  alt?: string;
  /** Maximum width of the container */
  maxWidth?: string;
  /** Maximum height of the container */
  maxHeight?: string;
  /** Additional CSS classes for the container */
  className?: string;
  /** Children (hotspots, overlays, etc.) */
  children?: ReactNode;
}

export interface MapHotspotProps {
  hotspot: Hotspot;
  /** Click handler */
  onClick?: () => void;
  /** Whether the hotspot is disabled */
  disabled?: boolean;
  /** Accessible label */
  ariaLabel: string;
  /** Optional tooltip text */
  title?: string;
  /** Additional CSS classes */
  className?: string;
  /** Content inside the hotspot (badges, icons, etc.) */
  children?: ReactNode;
  /** Show debug outline (for development) */
  debug?: boolean;
}

// ============================================================================
// ResponsiveMapContainer
// ============================================================================

export const ResponsiveMapContainer = forwardRef<HTMLDivElement, ResponsiveMapContainerProps>(
  function ResponsiveMapContainer(
    {
      backgroundSrc,
      aspectRatio = '9/16',
      alt = 'Kartenhintergrund',
      maxWidth = '600px',
      maxHeight = '100vh',
      className,
      children,
    },
    ref
  ) {
    return (
      <div
        ref={ref}
        className={cn(
          'relative mx-auto overflow-hidden',
          className
        )}
        style={{
          aspectRatio,
          maxWidth,
          maxHeight,
          // Derive width from height to maintain aspect ratio
          width: '100%',
        }}
      >
        {/* Background Image - fills container exactly */}
        <img
          src={backgroundSrc}
          alt={alt}
          className="absolute inset-0 w-full h-full"
          style={{
            objectFit: 'fill', // Fills exactly - no cropping, no letterboxing
          }}
          loading="lazy"
          draggable={false}
        />
        
        {/* Hotspot layer */}
        <div className="absolute inset-0 pointer-events-none">
          {children}
        </div>
      </div>
    );
  }
);

// ============================================================================
// MapHotspot
// ============================================================================

export function MapHotspot({
  hotspot,
  onClick,
  disabled = false,
  ariaLabel,
  title,
  className,
  children,
  debug = false,
}: MapHotspotProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-disabled={disabled}
      title={title}
      className={cn(
        // Base styles
        'absolute pointer-events-auto',
        'transition-all duration-200',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
        // Conditional styles
        disabled 
          ? 'cursor-not-allowed opacity-70' 
          : 'cursor-pointer hover:bg-white/10 active:bg-white/20',
        // Debug outline
        debug && 'border-2 border-red-500 bg-red-500/20',
        className
      )}
      style={{
        // Position at center point
        left: `${hotspot.position.x}%`,
        top: `${hotspot.position.y}%`,
        // Size as percentage
        width: `${hotspot.size.width}%`,
        height: `${hotspot.size.height}%`,
        // Center the hotspot on the position point
        transform: 'translate(-50%, -50%)',
        // Z-index for layering (default to y-position for natural stacking)
        zIndex: hotspot.zIndex ?? Math.floor(hotspot.position.y),
      }}
    >
      {children}
    </button>
  );
}

// ============================================================================
// Utility: Hotspot Indicator Components
// ============================================================================

interface HotspotBadgeProps {
  children: ReactNode;
  variant?: 'active' | 'locked' | 'notification';
  className?: string;
}

export function HotspotBadge({ children, variant = 'notification', className }: HotspotBadgeProps) {
  const variantStyles = {
    active: 'bg-gradient-to-r from-amber-400 to-orange-400 text-black animate-pulse',
    locked: 'bg-black/80 text-gray-300 border border-white/10',
    notification: 'bg-red-500 text-white',
  };
  
  return (
    <div
      className={cn(
        'absolute -top-1 left-1/2 -translate-x-1/2',
        'px-2 py-0.5 text-[10px] font-bold rounded-full shadow-lg whitespace-nowrap',
        'backdrop-blur-sm',
        variantStyles[variant],
        className
      )}
    >
      {children}
    </div>
  );
}

interface HotspotGlowProps {
  active?: boolean;
  className?: string;
}

export function HotspotGlow({ active = false, className }: HotspotGlowProps) {
  return (
    <div
      className={cn(
        'absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100',
        'transition-opacity duration-300 pointer-events-none',
        className
      )}
      style={{
        boxShadow: active
          ? '0 0 30px 10px rgba(251, 191, 36, 0.4), inset 0 0 20px rgba(251, 191, 36, 0.2)'
          : '0 0 20px 5px rgba(255, 255, 255, 0.15), inset 0 0 15px rgba(255, 255, 255, 0.1)',
      }}
    />
  );
}

// ============================================================================
// Utility: Position Calculator
// ============================================================================

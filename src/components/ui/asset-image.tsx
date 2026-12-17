import { forwardRef, ImgHTMLAttributes } from 'react';
import { getAssetPath, cn } from '@/lib/utils';

/** Ersatz für fehlende Bilder, als Daten-URL: er lädt auch dann, wenn der Server nicht erreichbar ist. */
export const ASSET_FALLBACK =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<rect x="6" y="6" width="52" height="52" rx="14" fill="#1a0930" stroke="#b7862f" stroke-width="3"/>' +
      '<path d="M32 18 46 32 32 46 18 32Z" fill="#b7862f"/></svg>',
  );

interface AssetImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  /** Asset path starting with /assets/ or assets/ */
  src: string;
  /** Fallback to show if image fails to load */
  fallback?: string;
}

/**
 * AssetImage - A wrapper for images that automatically handles
 * the correct asset path for both development and production.
 * 
 * Usage:
 * <AssetImage src="/assets/ui_items/ui_coin.webp" alt="Coin" />
 * 
 * This component will automatically prepend the correct base path
 * in production (/casino-idle-slots/) while working normally in development.
 */
export const AssetImage = forwardRef<HTMLImageElement, AssetImageProps>(
  ({ src, alt, className, fallback, onError, ...props }, ref) => {
    const resolvedSrc = getAssetPath(src);
    
    const handleError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
      const image = e.currentTarget;
      const replacement = fallback ? getAssetPath(fallback) : ASSET_FALLBACK;
      // Nur einmal tauschen: fehlt auch der Ersatz, käme sonst Fehler auf Fehler.
      if (image.getAttribute('src') !== replacement && image.getAttribute('src') !== ASSET_FALLBACK) {
        image.src = replacement;
      }
      onError?.(e);
    };

    return (
      <img
        ref={ref}
        src={resolvedSrc}
        alt={alt || ''}
        className={cn(className)}
        onError={handleError}
        {...props}
      />
    );
  }
);

AssetImage.displayName = 'AssetImage';


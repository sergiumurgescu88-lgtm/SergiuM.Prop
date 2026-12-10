'use client';

import { memo, useState, type ReactNode } from 'react';

export interface OptimizedImageProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  sizes?: string;
  className?: string;
  priority?: boolean;
  fallback?: ReactNode;
}

function deriveWebpPath(src: string): string | null {
  if (!src || !src.startsWith('/src/assets/images/')) return null;
  if (src.endsWith('.jpg') || src.endsWith('.jpeg') || src.endsWith('.png')) {
    return src.replace(/\.(jpg|jpeg|png)$/i, '.webp');
  }
  return null;
}

/**
 * Responsive image component with automatic WebP `<picture>` negotiation,
 * native lazy loading, async decoding, and explicit intrinsic dimensions to
 * prevent Cumulative Layout Shift (CLS).
 */
export const OptimizedImage = memo(function OptimizedImage({
  src,
  alt,
  width,
  height,
  sizes,
  className,
  priority = false,
  fallback,
}: OptimizedImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed && fallback) {
    return <>{fallback}</>;
  }

  const webpSrc = deriveWebpPath(src);

  return (
    <picture className="contents">
      {webpSrc && <source srcSet={webpSrc} sizes={sizes} type="image/webp" />}
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        sizes={sizes}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : 'auto'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
      />
    </picture>
  );
});

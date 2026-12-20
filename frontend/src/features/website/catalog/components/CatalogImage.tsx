import React, { useState } from 'react'
import { cn } from '@/lib/cn'

export interface CatalogImageProps {
  src?: string | null
  alt: string
  className?: string
  loading?: 'lazy' | 'eager'
  /** Material Symbols name shown when there is no image or it fails to load. */
  icon?: string
  /** Classes for the placeholder icon. */
  iconClassName?: string
  testId?: string
}

/** Catalog image that falls back to a neutral icon when the URL is missing or fails to load. */
export const CatalogImage: React.FC<CatalogImageProps> = ({
  src,
  alt,
  className,
  loading,
  icon = 'medication',
  iconClassName,
  testId,
}) => {
  // Remember which URL failed, so a new `src` is tried again without an effect.
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (!src || failedSrc === src) {
    return (
      <span
        data-testid="catalog-image-placeholder"
        className={cn('material-symbols-outlined text-icon-4xl text-on-surface-variant/40', iconClassName)}
        aria-hidden="true"
      >
        {icon}
      </span>
    )
  }

  return (
    <img
      data-testid={testId}
      src={src}
      alt={alt}
      className={className}
      loading={loading}
      onError={() => setFailedSrc(src)}
    />
  )
}

export default CatalogImage

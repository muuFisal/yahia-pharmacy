import React, { useState } from 'react';
import { useBranding } from '@/hooks/useBranding';
import { useTheme } from '@/hooks/useTheme';
import { brandLogoCandidates } from '@/lib/brandLogo';
import { cn } from '@/lib/cn';

interface BrandMarkProps {
  /** `icon` = compact mark, `logo` = full logo (see `brandLogoCandidates`). */
  variant?: 'icon' | 'logo';
  /** Classes of the image (size + fit). */
  className?: string;
  /** Classes of the neutral fallback box (its size). */
  fallbackClassName?: string;
}

/**
 * The brand image from the identity settings, theme-aware. A failing image falls back to the next candidate;
 * without any usable image a neutral generic icon is shown (the frontend bundles no client mark).
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ variant = 'icon', className, fallbackClassName }) => {
  const { brandName, settings } = useBranding();
  const { theme } = useTheme();
  const candidates = brandLogoCandidates(settings, theme, variant);
  // Images that failed to load are skipped: a broken `logo_dark` falls back to `logo`, then the icon.
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const src = candidates.find((candidate) => !failed.has(candidate));

  if (!src) {
    return (
      <span
        data-testid="brand-mark-fallback"
        role="img"
        aria-label={brandName}
        className={cn(
          'inline-flex items-center justify-center shrink-0 rounded-xl bg-surface-container-high text-primary dark:text-primary-container',
          fallbackClassName ?? 'h-9 w-9',
        )}
      >
        <span className="material-symbols-outlined text-icon-lg" aria-hidden="true">local_pharmacy</span>
      </span>
    );
  }

  return (
    <img
      key={src}
      src={src}
      alt={brandName}
      className={className}
      onError={() => setFailed((prev) => new Set(prev).add(src))}
    />
  );
};

export default BrandMark;

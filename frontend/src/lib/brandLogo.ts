import type { StorefrontSettings } from '@/app/context'

/**
 * The uploaded brand images to try, best first (duplicates removed).
 * - `icon`: the compact mark (navbar, loader, sidebar, sign-in) -> `logo_icon`, then the themed logos.
 * - `logo`: the full logo (footer) -> the themed logos, then `logo_icon`.
 * Themed logos are `logo_dark` then `logo` in dark mode, `logo` in light mode.
 * An empty list means no image is configured: the caller shows the neutral generic icon, never a bundled client mark.
 */
export function brandLogoCandidates(
  settings: StorefrontSettings | null | undefined,
  theme: 'light' | 'dark',
  variant: 'icon' | 'logo',
): string[] {
  const themed = theme === 'dark' ? [settings?.logoDark, settings?.logo] : [settings?.logo]
  const ordered = variant === 'icon' ? [settings?.logoIcon, ...themed] : [...themed, settings?.logoIcon]
  return [...new Set(ordered.filter((src): src is string => Boolean(src)))]
}


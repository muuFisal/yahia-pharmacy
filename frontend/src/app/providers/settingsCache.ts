import type { StorefrontSettings } from '../context';

const SETTINGS_KEY = 'storefront_settings';
const TIMESTAMP_KEY = 'storefront_settings_timestamp';
/** Cached storefront settings stay fresh for 24 hours (non-sensitive, public data). */
export const SETTINGS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export function readCachedSettings(): StorefrontSettings | null {
  const saved = localStorage.getItem(SETTINGS_KEY);
  if (!saved) return null;
  try {
    return JSON.parse(saved) as StorefrontSettings;
  } catch (e) {
    console.warn('Failed to parse cached storefront settings:', e);
    return null;
  }
}

export function writeCachedSettings(settings: StorefrontSettings, now: number): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  localStorage.setItem(TIMESTAMP_KEY, String(now));
}

/** A hard reload (F5) always bypasses the cache; other navigations reuse it within the TTL. */
function isReloadNavigation(): boolean {
  const entry = performance.getEntriesByType?.('navigation')?.[0] as
    | PerformanceNavigationTiming
    | undefined;
  return entry?.type === 'reload';
}

export function isCacheFresh(now: number): boolean {
  const cached = localStorage.getItem(SETTINGS_KEY);
  const cachedTime = localStorage.getItem(TIMESTAMP_KEY);
  return Boolean(
    cached && cachedTime && !isReloadNavigation() && now - Number(cachedTime) < SETTINGS_CACHE_TTL_MS,
  );
}

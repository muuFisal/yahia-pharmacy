import type { StorefrontSettings } from '../context';

const SETTINGS_KEY = 'storefront_settings';
const TIMESTAMP_KEY = 'storefront_settings_timestamp';
/** Cached storefront settings stay fresh for 24 hours (non-sensitive, public data). */
export const SETTINGS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

/** One entry per language: the public payload is locale-resolved (`*_display`). */
const settingsKey = (language: string): string => `${SETTINGS_KEY}:${language}`;
const timestampKey = (language: string): string => `${TIMESTAMP_KEY}:${language}`;

export function readCachedSettings(language: string): StorefrontSettings | null {
  const saved = localStorage.getItem(settingsKey(language));
  if (!saved) return null;
  try {
    return JSON.parse(saved) as StorefrontSettings;
  } catch (e) {
    console.warn('Failed to parse cached storefront settings:', e);
    return null;
  }
}

export function writeCachedSettings(language: string, settings: StorefrontSettings, now: number): void {
  localStorage.setItem(settingsKey(language), JSON.stringify(settings));
  localStorage.setItem(timestampKey(language), String(now));
}

/** Forgets every language's cached settings (after the admin saves, or on demand). */
export function clearCachedSettings(): void {
  const doomed: string[] = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key && (key.startsWith(`${SETTINGS_KEY}:`) || key.startsWith(`${TIMESTAMP_KEY}:`))) doomed.push(key);
  }
  doomed.forEach((key) => localStorage.removeItem(key));
}

/** A hard reload (F5) always bypasses the cache; other navigations reuse it within the TTL. */
function isReloadNavigation(): boolean {
  const entry = performance.getEntriesByType?.('navigation')?.[0] as
    | PerformanceNavigationTiming
    | undefined;
  return entry?.type === 'reload';
}

export function isCacheFresh(language: string, now: number): boolean {
  const cached = localStorage.getItem(settingsKey(language));
  const cachedTime = localStorage.getItem(timestampKey(language));
  return Boolean(
    cached && cachedTime && !isReloadNavigation() && now - Number(cachedTime) < SETTINGS_CACHE_TTL_MS,
  );
}

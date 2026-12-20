import type { StorefrontSettings } from '../context';

// v3: the mapped settings gained `navigation`, `messaging` and the Phase-6 identity/contact/platform keys.
// v4: they gained `privacy` (consent banner). Older copies lack these groups (no menu, no WhatsApp actions,
// no consent banner) and must never be served.
const SETTINGS_KEY = 'storefront_settings_v4';
const TIMESTAMP_KEY = 'storefront_settings_timestamp_v4';
const LEGACY_PREFIXES = [
  'storefront_settings:',
  'storefront_settings_timestamp:',
  'storefront_settings_v2:',
  'storefront_settings_timestamp_v2:',
  'storefront_settings_v3:',
  'storefront_settings_timestamp_v3:',
];
/**
 * A cached copy younger than this paints at once while the API revalidates it in the background
 * (stale-while-revalidate: every load still asks the API). An older copy makes the first paint wait for the
 * request (bounded by the provider's init timeout); it stays the outage fallback either way.
 */
export const SETTINGS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

/** One entry per language: the public payload is locale-resolved (`*_display`). */
export const settingsKey = (language: string): string => `${SETTINGS_KEY}:${language}`;
export const timestampKey = (language: string): string => `${TIMESTAMP_KEY}:${language}`;

/** Removes pre-v3 cache entries (one per language). Safe to call repeatedly. */
export function purgeLegacySettings(): void {
  try {
    const doomed: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && LEGACY_PREFIXES.some((prefix) => key.startsWith(prefix))) doomed.push(key);
    }
    doomed.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Storage unavailable: nothing to purge.
  }
}

purgeLegacySettings();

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

/**
 * The orders WhatsApp number from any cached language (the number is not translatable). Lets the "send anyway"
 * fallback work when the API is down and the live settings never loaded. Null when nothing usable is cached.
 */
export function readCachedOrdersWhatsappPhone(preferredLanguage?: string): string | null {
  try {
    const languages = [preferredLanguage, 'ar', 'en'].filter((l): l is string => Boolean(l));
    for (const language of languages) {
      const phone = readCachedSettings(language)?.ordersWhatsappPhone;
      if (typeof phone === 'string' && phone.trim() !== '') return phone;
    }
  } catch {
    // Storage unavailable.
  }
  return null;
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

export function isCacheFresh(language: string, now: number): boolean {
  const cached = localStorage.getItem(settingsKey(language));
  const cachedTime = localStorage.getItem(timestampKey(language));
  return Boolean(cached && cachedTime && now - Number(cachedTime) < SETTINGS_CACHE_TTL_MS);
}

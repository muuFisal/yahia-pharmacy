import { colorVarName, hexToRgbChannels } from '../../theme/tokens';
import type { StorefrontSettings } from '../context';

/** Color keys the storefront settings API may override (see StorefrontSettings.colors). */
const SETTINGS_COLOR_KEYS = [
  'primary',
  'secondary',
  'primaryContainer',
  'secondaryContainer',
  'background',
  'surface',
  'onBackground',
  'onSurface',
  'error',
] as const;

type ThemeColorOverrides = NonNullable<NonNullable<StorefrontSettings['colors']>['light']>;

function upsertMeta(name: 'description' | 'keywords', content: string): void {
  let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.name = name;
    document.head.appendChild(el);
  }
  el.content = content;
}

function applyColors(s: StorefrontSettings, theme: 'light' | 'dark'): void {
  // Admin colors from the settings API override the generated defaults in
  // src/theme/tokens.css; keys the API leaves out fall back to those defaults.
  const themeColors: ThemeColorOverrides = s.colors?.[theme] || s.colors?.light || {};
  const root = document.documentElement.style;
  SETTINGS_COLOR_KEYS.forEach((key) => {
    const val = themeColors[key];
    if (val) root.setProperty(colorVarName(key), val);
    else root.removeProperty(colorVarName(key));
  });
  const rgb = themeColors.primary ? hexToRgbChannels(themeColors.primary) : null;
  if (rgb) root.setProperty('--primary-rgb', rgb);
  else root.removeProperty('--primary-rgb');
}

function applyRadius(roundness: string): void {
  const value = parseInt(roundness);
  const unit = roundness.replace(String(value), '') || 'px';
  if (isNaN(value)) return;
  const root = document.documentElement.style;
  root.setProperty('--radius-default', `${value / 2}${unit}`);
  root.setProperty('--radius-lg', `${value}${unit}`);
  root.setProperty('--radius-xl', `${value * 1.5}${unit}`);
  root.setProperty('--radius-2xl', `${value * 3}${unit}`);
}

function applyFavicon(href: string): void {
  let el = document.getElementById('favicon') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.id = 'favicon';
    el.rel = 'icon';
    document.head.appendChild(el);
  }
  el.href = href;
}

/** Applies storefront settings to the document: title, meta tags, color vars, radius, favicon. */
export function applyDocumentBranding(s: StorefrontSettings, theme: 'light' | 'dark'): void {
  if (s.brandName) document.title = s.brandName;
  if (s.metaDescription) upsertMeta('description', s.metaDescription);
  if (s.metaKeywords) upsertMeta('keywords', s.metaKeywords);
  applyColors(s, theme);
  if (s.roundness) applyRadius(s.roundness);
  if (s.favicon) applyFavicon(s.favicon);
}

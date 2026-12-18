/** Color keys the settings API accepts and the storefront applies as CSS variables (backend SettingDefinitions::COLOR_KEYS). */
export const SETTINGS_COLOR_KEYS = [
  'primary',
  'primaryContainer',
  'secondary',
  'secondaryContainer',
  'background',
  'surface',
  'onBackground',
  'onSurface',
  'error',
] as const;

export type SettingsColorKey = (typeof SETTINGS_COLOR_KEYS)[number];
export type SettingsColorMode = 'light' | 'dark';

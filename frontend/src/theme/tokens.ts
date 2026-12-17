/**
 * Single source of design tokens.
 *
 * `npm run tokens:generate` turns `colors` into `src/theme/tokens.css`
 * (`:root` = light, `.dark` = dark). tailwind.config.js maps every color key
 * to `var(--color-<kebab-key>)`, so components only use semantic classes.
 *
 * Values reproduce the look the client approved (captured from the running app
 * before the token refactor). Runtime overrides come from the storefront
 * settings API (`settings.colors`) on top of these defaults; tokens whose light
 * value is `var(--color-…)` follow those overrides automatically.
 */

/** `color-mix` translucency that keeps the exact rgba of a former `bg-x/NN` class. */
const mix = (color: string, percent: number): string =>
  `color-mix(in srgb, ${color} ${percent}%, transparent)`;
const ref = (name: string): string => `var(--color-${name})`;

/** Raw palette values the approved look was built with (Tailwind v3 defaults). */
const SLATE = {
  50: '#f8fafc',
  100: '#f1f5f9',
  200: '#e2e8f0',
  500: '#64748b',
  700: '#334155',
  800: '#1e293b',
  900: '#0f172a',
  950: '#020617',
} as const;

/** Social brand colors are identical in both themes. */
const SOCIAL = {
  whatsapp: '#25d366',
  facebook: '#1877f2',
  instagram: '#e4405f',
  instagramFrom: '#f9ce34',
  instagramVia: '#ee2a7b',
  instagramTo: '#6228d7',
  x: '#1b1b24',
  xBlack: '#000000', // footer X chip hover (announcement bar uses `x`)
  linkedin: '#0a66c2',
  youtube: '#ff0000',
  tiktok: '#000000',
} as const;

/** Accent colors shared by both themes (alpha-capable in Tailwind, e.g. `bg-success-accent/10`). */
const ACCENTS = {
  successAccent: '#10b981',
  successSolid: '#059669',
  successBright: '#34d399',
  warningAccent: '#f59e0b',
  infoAccent: '#3b82f6',
  errorAccent: '#ef4444',
  positiveAccent: '#22c55e',
  highlightAccent: '#a855f7',
  ambientAccent: '#4f46e5',
} as const;

const light = {
  // --- Material-style core (unchanged names; non-alpha in Tailwind) ---
  primary: '#C8262E', // Pharmacy red (logo)
  primaryContainer: '#A91F27',
  onPrimary: '#ffffff',
  onPrimaryContainer: '#ffffff',
  secondary: '#173E73', // Yahia navy (logo)
  secondaryContainer: '#24558F',
  onSecondary: '#ffffff',
  onSecondaryContainer: '#ffffff',
  tertiary: '#0d9488',
  tertiaryContainer: '#14b8a6',
  onTertiary: '#ffffff',
  onTertiaryContainer: '#ccfbf1',
  background: '#F8FAFC',
  onBackground: '#172033',
  surface: '#FFFFFF',
  onSurface: '#172033',
  surfaceVariant: '#f1f5f9',
  onSurfaceVariant: '#475569',
  outline: '#94a3b8',
  outlineVariant: '#e2e8f0',
  surfaceDim: '#f1f5f9',
  surfaceBright: '#ffffff',
  surfaceContainerLowest: '#ffffff',
  surfaceContainerLow: '#f8fafc',
  surfaceContainer: '#f1f5f9',
  surfaceContainerHigh: '#e2e8f0',
  surfaceContainerHighest: '#cbd5e1',
  error: '#DC2626',
  onError: '#ffffff',
  errorContainer: '#ffe4e6',
  onErrorContainer: '#9f1239',

  // --- Status families (alpha-capable) ---
  success: '#059669',
  onSuccess: '#ffffff',
  successContainer: '#d1fae5',
  onSuccessContainer: '#065f46',
  warning: '#d97706',
  onWarning: '#ffffff',
  warningContainer: '#fef3c7',
  onWarningContainer: '#92400e',
  info: '#2563eb',
  onInfo: '#ffffff',
  infoContainer: '#dbeafe',
  onInfoContainer: '#1e40af',
  positive: '#16a34a',
  highlight: '#9333ea',
  ...ACCENTS,
  ...SOCIAL,

  // --- Surfaces ---
  panel: ref('surface'),
  panelElevated: ref('surface'),
  canvas: ref('surface-container-lowest'),
  footerSurface: ref('surface-container-highest'),
  cardSurface: ref('surface'),
  tileSurface: ref('surface'),
  dashboardCanvas: ref('surface-container-low'),
  errorPageFrom: ref('surface'),
  errorPageTo: ref('surface-container-low'),
  mutedSurface: ref('surface-container'),
  mutedSurfaceHover: ref('surface-container'),
  mutedSurfaceSoft: ref('surface-container'),
  mutedSurfaceFaint: ref('surface-container'),
  subtleSurface: ref('surface-container-low'),
  subtleSurfaceFaint: ref('surface-container-low'),
  switchTrack: ref('surface-container-highest'),
  surfaceHover: ref('surface-container-high'),
  surfaceHoverSubtle: ref('surface-container-low'),
  surfaceHoverSoft: ref('surface-container-low'),

  // --- Translucent (glass) surfaces ---
  glassSurface40: mix(ref('surface'), 40),
  glassSurface60: mix(ref('surface'), 60),
  glassSurface80: mix(ref('surface'), 80),
  glassSurface90: mix(ref('surface'), 90),
  glassSurface95: mix(ref('surface'), 95),
  glassPanel: mix(ref('surface'), 70),
  fieldSurface: mix(ref('surface'), 70),
  inputSurface: mix(ref('surface'), 60),
  glassControl: mix(ref('surface'), 80),
  glassControlHover: ref('surface-container-high'),
  loadingScrim: mix(ref('surface-container-low'), 90),
  washSurface: mix(ref('surface-container-low'), 50),
  washSurfaceFaint: mix(ref('surface-container-low'), 50),
  socialChip: mix(ref('surface-container-high'), 80),

  // --- Borders ---
  divider: ref('outline-variant'),
  outlineSoft: ref('outline-variant'),
  fieldBorder: ref('outline-variant'),
  modalBorder: mix(ref('outline-variant'), 60),
  footerBorder: ref('outline-variant'),
  footerDivider: ref('outline-variant'),
  dividerFaint: ref('surface-container'),
  dividerFaintSoft: ref('surface-container'),
  announcementBorder: mix(ref('primary-container'), 20),
  hairline: mix(SLATE[200], 20),

  // --- Text ---
  textSubtle: ref('on-surface-variant'),
  destructive: '#e11d48',
  destructiveHover: '#fff1f2',
  bannerCtaText: SLATE[900],
  bannerCtaHover: SLATE[50],
  codeSurface: SLATE[900],
  onCodeSurface: SLATE[100],

  // --- Gradients ---
  announcementEdge: ref('primary'),
  announcementCenter: ref('primary-container'),
  fabFrom: ref('primary'),
  fabTo: ref('primary-container'),

  // --- Status tints ---
  errorSoft: '#fee2e2',
};

export type ColorToken = keyof typeof light;
export type ColorScheme = Record<ColorToken, string>;

const dark: ColorScheme = {
  primary: '#F0525B',
  primaryContainer: '#C8262E',
  onPrimary: '#042f2e',
  onPrimaryContainer: '#ccfbf1',
  secondary: '#6EA1D8',
  secondaryContainer: '#294F7D',
  onSecondary: '#082f49',
  onSecondaryContainer: '#e0f2fe',
  tertiary: '#5eead4',
  tertiaryContainer: '#0f766e',
  onTertiary: '#042f2e',
  onTertiaryContainer: '#ccfbf1',
  background: '#0C1420',
  onBackground: '#F8FAFC',
  surface: '#131E2B',
  onSurface: '#F8FAFC',
  surfaceVariant: '#1a2c3a',
  onSurfaceVariant: '#94a3b8',
  outline: '#475569',
  outlineVariant: '#334155',
  surfaceDim: '#0b1319',
  surfaceBright: '#111e28',
  surfaceContainerLowest: '#060b0f',
  surfaceContainerLow: '#0e1720',
  surfaceContainer: '#111e28',
  surfaceContainerHigh: '#1a2c3a',
  surfaceContainerHighest: '#243b4d',
  error: '#F87171',
  onError: '#4c0519',
  errorContainer: '#881337',
  onErrorContainer: '#ffe4e6',

  success: '#34d399',
  onSuccess: '#022c22',
  successContainer: '#064e3b',
  onSuccessContainer: '#a7f3d0',
  warning: '#fbbf24',
  onWarning: '#451a03',
  warningContainer: '#78350f',
  onWarningContainer: '#fde68a',
  info: '#60a5fa',
  onInfo: '#172554',
  infoContainer: '#1e3a8a',
  onInfoContainer: '#bfdbfe',
  positive: '#4ade80',
  highlight: '#c084fc',
  ...ACCENTS,
  ...SOCIAL,

  panel: SLATE[900],
  panelElevated: SLATE[800],
  canvas: SLATE[950],
  footerSurface: SLATE[950],
  cardSurface: mix(SLATE[900], 60),
  tileSurface: mix(SLATE[900], 50),
  dashboardCanvas: mix(SLATE[950], 30),
  errorPageFrom: SLATE[950],
  errorPageTo: SLATE[900],
  mutedSurface: SLATE[800],
  mutedSurfaceHover: SLATE[700],
  mutedSurfaceSoft: mix(SLATE[800], 50),
  mutedSurfaceFaint: mix(SLATE[800], 40),
  subtleSurface: mix(SLATE[800], 60),
  subtleSurfaceFaint: mix(SLATE[800], 40),
  switchTrack: SLATE[700],
  surfaceHover: SLATE[800],
  surfaceHoverSubtle: SLATE[800],
  surfaceHoverSoft: mix(SLATE[800], 50),

  glassSurface40: mix(SLATE[900], 40),
  glassSurface60: mix(SLATE[900], 60),
  glassSurface80: mix(SLATE[900], 80),
  glassSurface90: mix(SLATE[900], 90),
  glassSurface95: mix(SLATE[900], 95),
  glassPanel: mix(SLATE[900], 60),
  fieldSurface: mix(SLATE[900], 40),
  inputSurface: mix(SLATE[950], 60),
  glassControl: mix(SLATE[800], 80),
  glassControlHover: mix(SLATE[700], 80),
  loadingScrim: mix(SLATE[950], 95),
  washSurface: mix(SLATE[800], 10),
  washSurfaceFaint: mix(SLATE[800], 5),
  socialChip: mix('#ffffff', 6),

  divider: SLATE[800],
  outlineSoft: mix(SLATE[800], 80),
  fieldBorder: mix(SLATE[800], 85),
  modalBorder: mix(SLATE[800], 85),
  footerBorder: mix(SLATE[800], 60),
  footerDivider: mix(SLATE[800], 50),
  dividerFaint: SLATE[800],
  dividerFaintSoft: mix(SLATE[800], 80),
  announcementBorder: mix(SLATE[700], 40),
  hairline: mix(SLATE[200], 20),

  textSubtle: SLATE[500],
  destructive: '#e11d48',
  destructiveHover: mix('#4c0519', 20),
  bannerCtaText: SLATE[900],
  bannerCtaHover: SLATE[50],
  codeSurface: SLATE[900],
  onCodeSurface: SLATE[100],

  announcementEdge: SLATE[900],
  announcementCenter: SLATE[800],
  fabFrom: mix(SLATE[900], 90),
  fabTo: mix(SLATE[950], 90),

  errorSoft: mix('#450a0a', 50),
};

/** Keys Tailwind maps as alpha-capable (`color-mix` with `<alpha-value>`). They had no usages before the token refactor. */
export const ALPHA_CAPABLE_COLORS: readonly ColorToken[] = [
  'success',
  'onSuccess',
  'successContainer',
  'onSuccessContainer',
  'warning',
  'onWarning',
  'warningContainer',
  'onWarningContainer',
  'info',
  'onInfo',
  'infoContainer',
  'onInfoContainer',
  'positive',
  'highlight',
  ...(Object.keys(ACCENTS) as ColorToken[]),
  ...(Object.keys(SOCIAL) as ColorToken[]),
];

/** Keys exposed in Tailwind under the `social-` prefix (`bg-social-whatsapp`). */
export const SOCIAL_COLORS: readonly ColorToken[] = Object.keys(SOCIAL) as ColorToken[];

export type FontOption = { id: string; label: string; family: string };

const fonts: FontOption[] = [
  { id: 'cairo', label: 'Cairo', family: '"Cairo", sans-serif' },
  { id: 'tajawal', label: 'Tajawal', family: '"Tajawal", sans-serif' },
  { id: 'inter', label: 'Inter', family: '"Inter", sans-serif' },
];

/** Text colors offered by the rich text editor toolbar (content data, not theme). */
export const EDITOR_TEXT_COLORS: readonly string[] = [
  '#000000', '#4b5563', '#d1d5db', '#ef4444',
  '#f97316', '#eab308', '#22c55e', '#3b82f6',
  '#6366f1', '#a855f7', '#ec4899', '#ffffff',
];

export const DESIGN_TOKENS = {
  colors: { light: light as ColorScheme, dark },
  fonts,
  roundness: {
    sm: '0.25rem',
    DEFAULT: '0.5rem',
    md: '0.75rem',
    lg: '1rem',
    xl: '1.5rem',
    full: '9999px',
  },
  spacing: {
    unit: '8px',
    containerMax: '1280px',
    gutter: '24px',
    marginMobile: '16px',
    marginDesktop: '32px',
    sidebarWidth: '280px',
  },
};

/** `primaryContainer` -> `primary-container`, `glassSurface80` -> `glass-surface-80` */
export const colorKebab = (key: string): string =>
  key
    .replace(/([A-Z])/g, '-$1')
    .replace(/(\d+)/g, '-$1')
    .toLowerCase();

/** `primaryContainer` -> `--color-primary-container` */
export const colorVarName = (key: string): string => `--color-${colorKebab(key)}`;

/** `#C8262E` -> `200, 38, 46` (for `rgba(var(--primary-rgb), a)` in CSS). */
export const hexToRgbChannels = (hex: string): string | null => {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
};

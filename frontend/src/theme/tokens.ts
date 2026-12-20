/**
 * Single source of design tokens.
 *
 * `npm run tokens:generate` turns `colors` into `src/theme/tokens.css`: the light values become
 * the `@theme static` block (Tailwind 4 registers every key as a `--color-<kebab-key>` theme
 * variable, so components only use semantic classes) and `.dark` overrides them.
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

/**
 * Text colours derived on a client brand colour (`theme/contrast.ts`, server `App\\Support\\ColorContrast`): white
 * or near-black (slate-950), whichever has the higher WCAG contrast. Keep in sync with ColorContrast::ON_*.
 */
export const ON_COLOR_CANDIDATES = { light: '#FFFFFF', dark: '#020617' } as const;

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

/**
 * Tailwind v3 preflight defaults that v4 dropped. The approved look relied on them, so they are
 * tokens now: `defaultBorder` is the colour of a bare `border` / `divide-*`, `placeholder` the
 * colour of an unstyled `::placeholder`, `defaultRing` the colour of a `ring-N` with no ring color
 * class (all three applied in globals.css).
 */
const GRAY = {
  200: '#e5e7eb',
  400: '#9ca3af',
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

// The nine brand keys match the backend neutral palette (SettingDefinitions::defaultColors(), Branding::DEFAULT_PRIMARY).
// Client colors come from the identity settings: inlined in the server head for the first paint, then applied at runtime.
const light = {
  // --- Material-style core (unchanged names; non-alpha in Tailwind) ---
  primary: '#475569',
  primaryContainer: '#334155',
  onPrimary: '#ffffff',
  onPrimaryContainer: '#ffffff',
  secondary: '#64748B',
  secondaryContainer: '#475569',
  onSecondary: '#ffffff',
  onSecondaryContainer: '#ffffff',
  tertiary: '#0d9488',
  tertiaryContainer: '#14b8a6',
  onTertiary: '#ffffff',
  onTertiaryContainer: '#ccfbf1',
  background: '#F8FAFC',
  onBackground: '#0F172A',
  surface: '#FFFFFF',
  onSurface: '#0F172A',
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
  // `success*` is the status family (toasts, badges, banners: background + on-colour pairs); `positive` is a
  // single foreground for "good" numbers and inline states (in-stock text, KPI deltas). Same hue, different job.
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

  // --- On-primary tints (hairlines, glows and chips drawn on a brand surface; follow the derived on-primary) ---
  onPrimaryFaint: mix(ref('on-primary'), 10),
  onPrimarySubtle: mix(ref('on-primary'), 15),
  onPrimaryLine: mix(ref('on-primary'), 20),
  onPrimaryOutline: mix(ref('on-primary'), 30),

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
  defaultBorder: GRAY[200],
  placeholder: GRAY[400],
  defaultRing: mix('#3b82f6', 50),
  dropShadowMd1: mix('#000000', 7),
  dropShadowMd2: mix('#000000', 6),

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
  primary: '#CBD5E1',
  primaryContainer: '#475569',
  onPrimary: '#042f2e',
  onPrimaryContainer: '#ccfbf1',
  secondary: '#94A3B8',
  secondaryContainer: '#334155',
  onSecondary: '#082f49',
  onSecondaryContainer: '#e0f2fe',
  tertiary: '#5eead4',
  tertiaryContainer: '#0f766e',
  onTertiary: '#042f2e',
  onTertiaryContainer: '#ccfbf1',
  background: '#0F172A',
  onBackground: '#F8FAFC',
  surface: '#1E293B',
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

  // --- On-primary tints (hairlines, glows and chips drawn on a brand surface; follow the derived on-primary) ---
  onPrimaryFaint: mix(ref('on-primary'), 10),
  onPrimarySubtle: mix(ref('on-primary'), 15),
  onPrimaryLine: mix(ref('on-primary'), 20),
  onPrimaryOutline: mix(ref('on-primary'), 30),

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
  defaultBorder: GRAY[200],
  placeholder: GRAY[400],
  defaultRing: mix('#3b82f6', 50),
  dropShadowMd1: mix('#000000', 7),
  dropShadowMd2: mix('#000000', 6),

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

/**
 * Classes that produced no visible CSS in Tailwind 3 and must stay dead in Tailwind 4.
 *
 * - Opacity modifiers on plain `var()` color tokens (`bg-primary/10`): only the alpha-capable
 *   tokens supported them in v3, so those classes were never generated, yet they still sit in the
 *   markup. Every color accepts a modifier in v4, so they would come alive.
 * - `via-surface`: only used inside two gradients whose `from-*` class is one of the dead ones
 *   above; v3 dropped the whole gradient, v4 would draw it.
 *
 * `renderTokensCss` excludes exactly these classes with `@source not inline(...)`; reviving one
 * is a design decision (remove it here).
 *
 * Revived on purpose (Phase 6, Task 10): the brand-tinted focus rings (`focus:ring-primary/10`,
 * `focus:ring-primary/20`, `focus-visible:ring-primary/20`, `focus-within:ring-primary/20`, `ring-primary/10`,
 * `ring-error/10`, `dark:ring-primary-container/10`). Dead, every focused field fell back to the v3 default
 * blue ring next to a brand-coloured border; alive, focus follows the client's brand colour. `noRawColors.test.ts` fails on any new
 * `<non-alpha token>/<NN>` usage that is not listed.
 */
/**
 * `<non-alpha token>/<NN>` classes that were dead in Tailwind 3 and are deliberately alive now (see above).
 * `noRawColors.test.ts` accepts exactly these plus `DEAD_CLASSES`; anything else is a new raw-opacity usage.
 */
export const REVIVED_CLASSES: readonly string[] = [
  'dark:ring-primary-container/10',
  'focus-visible:ring-primary/20',
  'focus-within:ring-primary/20',
  'focus:ring-primary/10',
  'focus:ring-primary/20',
  'ring-error/10',
  'ring-primary/10',
];

export const DEAD_CLASSES: readonly string[] = [
  'bg-error/10',
  'bg-outline-variant/20',
  'bg-outline-variant/30',
  'bg-primary-container/20',
  'bg-primary/0',
  'bg-primary/10',
  'bg-primary/15',
  'bg-primary/4',
  'bg-primary/40',
  'bg-primary/5',
  'bg-primary/70',
  'bg-primary/8',
  'bg-secondary/10',
  'bg-surface-container-high/40',
  'bg-surface-container-low/40',
  'bg-surface/60',
  'bg-surface/80',
  'bg-surface/90',
  'bg-surface/95',
  'border-error/20',
  'border-outline-variant/10',
  'border-outline-variant/15',
  'border-outline-variant/20',
  'border-outline-variant/30',
  'border-primary-container/20',
  'border-primary/10',
  'border-primary/20',
  'border-primary/30',
  'border-secondary/20',
  'dark:bg-error/20',
  'dark:bg-primary-container/15',
  'dark:bg-primary-container/20',
  'dark:bg-primary/15',
  'dark:bg-primary/20',
  'dark:bg-primary/5',
  'dark:bg-secondary/20',
  'dark:bg-surface-container/30',
  'dark:bg-surface/85',
  'dark:border-primary-container/20',
  'dark:border-primary/25',
  'dark:hover:bg-primary-container/25',
  'dark:hover:border-primary-container/30',
  'dark:hover:border-primary/30',
  'dark:hover:border-primary/45',
  'dark:hover:border-primary/50',
  'dark:hover:shadow-primary-container/15',
  'dark:shadow-primary-container/10',
  'from-primary/10',
  'from-primary/5',
  'from-secondary/5',
  'group-hover:bg-primary/10',
  'group-hover:shadow-primary/20',
  'hover:bg-error/10',
  'hover:bg-error/20',
  'hover:bg-error/90',
  'hover:bg-primary/15',
  'hover:bg-primary/20',
  'hover:bg-primary/5',
  'hover:border-primary/20',
  'hover:border-primary/30',
  'hover:border-primary/40',
  'hover:border-primary/45',
  'hover:border-primary/50',
  'hover:shadow-primary/10',
  'hover:shadow-primary/25',
  'hover:shadow-primary/30',
  'hover:shadow-primary/35',
  'hover:shadow-primary/40',
  'hover:shadow-primary/5',
  'hover:shadow-secondary/30',
  'hover:text-on-surface-variant/50',
  'placeholder:text-on-surface-variant/50',
  'shadow-error/15',
  'shadow-error/30',
  'shadow-primary/10',
  'shadow-primary/15',
  'shadow-primary/20',
  'shadow-primary/25',
  'shadow-primary/30',
  'shadow-secondary/20',
  'text-on-surface-variant/30',
  'text-on-surface-variant/40',
  'text-on-surface-variant/60',
  'to-primary/80',
  'via-primary/5',
  'via-surface'
];

export type FontOption = { id: string; label: string; family: string };

const fonts: FontOption[] = [
  { id: 'cairo', label: 'Cairo', family: '"Cairo", sans-serif' },
  { id: 'tajawal', label: 'Tajawal', family: '"Tajawal", sans-serif' },
  { id: 'inter', label: 'Inter', family: '"Inter", sans-serif' },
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
export const colorName = (key: string): string =>
  SOCIAL_COLORS.includes(key as ColorToken) ? `social-${colorKebab(key)}` : colorKebab(key);

/** `primaryContainer` -> `--color-primary-container`, `whatsapp` -> `--color-social-whatsapp` */
export const colorVarName = (key: string): string => `--color-${colorName(key)}`;

/** `#475569` -> `71, 85, 105` (for `rgba(var(--primary-rgb), a)` in CSS). */
export const hexToRgbChannels = (hex: string): string | null => {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
};

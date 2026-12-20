import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ALPHA_CAPABLE_COLORS, DEAD_CLASSES, DESIGN_TOKENS, REVIVED_CLASSES, SOCIAL_COLORS, colorKebab } from '../theme/tokens'

const root = process.cwd()

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return name === 'locales' ? [] : walk(full)
    return name.endsWith('.tsx') ? [full] : []
  })

const walkTs = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return name === 'locales' ? [] : walkTs(full)
    return name.endsWith('.ts') ? [full] : []
  })

const EXCLUDED: string[] = []
const sources = walk(join(root, 'src')).filter(
  (f) => !f.endsWith('.test.tsx') && !EXCLUDED.some((e) => f.endsWith(e)),
)

const RULES: Record<string, RegExp> = {
  'raw Tailwind palette color':
    /\b(?:bg|text|border|from|to|via|ring|fill|stroke|divide|shadow|outline|decoration|caret|accent|placeholder|scrollbar-thumb|scrollbar-track)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/,
  'arbitrary hex class': /\[#[0-9a-fA-F]{3,8}\]/,
  // 3, 4, 6 and 8 digit forms (#abc, #abcd, #aabbcc, #aabbccdd).
  'hex literal': /(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b(?![-\w])/,
  // Literal rgb()/hsl() colours (arbitrary shadows, gradients, inline styles) must be neutral black/white
  // or come from a CSS variable (`rgba(var(--primary-rgb), 0.08)`); a chromatic literal is a raw colour.
  'chromatic rgb()/hsl() literal': /(?:rgba?|hsla?)\(\s*(?!var\(|0\s*,\s*0\s*,\s*0\b|255\s*,\s*255\s*,\s*255\b)[\d.]/,
  'arbitrary px font size': /\btext-\[\d+px\]/,
}

/** Production .ts modules count too (a hex constant in a .ts file is as raw as one in a .tsx). */
const tsSources = walkTs(join(root, 'src')).filter(
  (f) => !/\.test\.ts$/.test(f) && !/[\\/]theme[\\/]tokens(?:Css)?\.ts$/.test(f) && !/[\\/]test[\\/]/.test(f),
)

describe('no raw colors in .tsx / .ts', () => {
  it.each(Object.entries(RULES))('has no %s', (_name, pattern) => {
    const hits: string[] = []
    for (const file of [...sources, ...tsSources]) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        if (pattern.test(line)) hits.push(`${relative(root, file)}:${i + 1}`)
      })
    }
    expect(hits).toEqual([])
  })

  it('catches the shapes it used to miss', () => {
    expect(RULES['hex literal'].test("color: '#abc'")).toBe(true)
    expect(RULES['hex literal'].test("color: '#C8262E80'")).toBe(true)
    expect(RULES['hex literal'].test('href="#main"')).toBe(false)
    expect(RULES['chromatic rgb()/hsl() literal'].test('shadow-[0_0_4px_rgba(53,37,205,0.2)]')).toBe(true)
    expect(RULES['chromatic rgb()/hsl() literal'].test('shadow-[0_12px_30px_rgba(0,0,0,0.08)]')).toBe(false)
    expect(RULES['chromatic rgb()/hsl() literal'].test('rgba(var(--primary-rgb),0.08)')).toBe(false)
    expect(RULES['raw Tailwind palette color'].test('scrollbar-thumb-slate-300')).toBe(true)
  })
})

/**
 * Opacity modifiers on non-alpha tokens (plain `var()` colors) generated no CSS in Tailwind 3, and
 * every pre-existing usage was kept dead on purpose so the approved look does not change. Tailwind 4
 * would bring them to life, so tokens.css excludes exactly the classes in `DEAD_CLASSES`
 * (`@source not inline`). Reviving them is a separate design decision. Any NEW
 * `<non-alpha token>/<NN>` usage (variants included) must either use an alpha-capable token / a baked
 * translucent token from src/theme/tokens.ts, or be added to that list on purpose.
 */
const DEAD = new Set<string>(DEAD_CLASSES)
/** Deliberately revived (Phase 6 Task 10, brand focus rings): alive in CSS, still listed so the guard knows them. */
const REVIVED = new Set<string>(REVIVED_CLASSES)

/** Every .ts/.tsx under src (tests included) except the token file that holds the list itself. */
const scriptFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return name === 'locales' ? [] : scriptFiles(full)
    return /\.tsx?$/.test(name) && !full.endsWith('tokens.ts') ? [full] : []
  })

describe('no new dead opacity modifiers', () => {
  it('only uses <token>/<NN> on alpha-capable tokens (or listed dead classes), and lists no stale entry', () => {
    const nonAlpha = Object.keys(DESIGN_TOKENS.colors.light)
      .filter((k) => !(ALPHA_CAPABLE_COLORS as readonly string[]).includes(k))
      .map(colorKebab)
      .sort((a, b) => b.length - a.length)
    const pattern = new RegExp(
      String.raw`(?<=^|[\s"'\u0060{}(,])((?:[^\s"'\u0060]+:)*!?(?:bg|text|border(?:-[xytblrse])?|from|via|to|ring|shadow|fill|stroke|divide|outline|placeholder|decoration|caret|accent)-(?:${nonAlpha.join('|')})\/\d+!?)(?![\w/-])`,
      'g',
    )
    // Legacy leading-`!` important forms are matched too (F-2).
    const probe = nonAlpha[0]
    expect([...`hover:!bg-${probe}/10 !text-${probe}/20`.matchAll(pattern)].map((m) => m[1])).toEqual([
      `hover:!bg-${probe}/10`,
      `!text-${probe}/20`,
    ])
    const hits: string[] = []
    const used = new Set<string>()
    for (const file of scriptFiles(join(root, 'src'))) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        for (const m of line.matchAll(pattern)) {
          used.add(m[1])
          if (!DEAD.has(m[1]) && !REVIVED.has(m[1])) hits.push(`${relative(root, file)}:${i + 1} ${m[1]}`)
        }
      })
    }
    expect(hits).toEqual([])
    // Arbitrary/parameterised variants and the `!` suffix are matched too (the exclusion is exact-match).
    // `via-surface` is dead everywhere (v3 dropped both gradients that use it): it may only appear there.
    const viaSurface = scriptFiles(join(root, 'src'))
      .filter((f) => !f.endsWith('noRawColors.test.ts'))
      .filter((f) => /(?<![\w-])via-surface(?![\w-])/.test(readFileSync(f, 'utf8')))
      .map((f) => relative(root, f).replace(/\\/g, '/'))
      .sort()
    expect(viaSurface).toEqual([
      'src/features/website/components/sections/HeroSection.tsx',
      'src/features/website/components/sections/OffersSection.tsx',
    ])
    // `via-surface` is the one non-modifier entry (see tokens.ts); every other entry must still be used.
    expect(DEAD_CLASSES.filter((cls) => cls !== 'via-surface' && !used.has(cls))).toEqual([])
    expect(REVIVED_CLASSES.filter((cls) => !used.has(cls) || DEAD.has(cls))).toEqual([])
  })
})

/** The 31 color tokens that existed before the token refactor (Material-style core). */
const CORE_TOKENS = new Set([
  'primary', 'primaryContainer', 'onPrimary', 'onPrimaryContainer',
  'secondary', 'secondaryContainer', 'onSecondary', 'onSecondaryContainer',
  'tertiary', 'tertiaryContainer', 'onTertiary', 'onTertiaryContainer',
  'background', 'onBackground', 'surface', 'onSurface', 'surfaceVariant', 'onSurfaceVariant',
  'outline', 'outlineVariant', 'surfaceDim', 'surfaceBright',
  'surfaceContainerLowest', 'surfaceContainerLow', 'surfaceContainer',
  'surfaceContainerHigh', 'surfaceContainerHighest',
  'error', 'onError', 'errorContainer', 'onErrorContainer',
])

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
/** The class appears as a whole token (so `dark:bg-panel-elevated` does not count as `dark:bg-panel`). */
const hasToken = (line: string, cls: string): boolean =>
  new RegExp(`(?<![\\w:/-])${escapeRegExp(cls)}(?![\\w/-])`).test(line)

describe('theme-flipping tokens keep their dark: copy', () => {
  it('matches the dark: copy as a whole class token', () => {
    expect(hasToken('bg-foo dark:bg-foo-elevated', 'dark:bg-foo')).toBe(false)
    expect(hasToken('bg-foo dark:bg-foo', 'dark:bg-foo')).toBe(true)
    expect(hasToken("'bg-foo/50 dark:bg-foo/50'", 'dark:bg-foo/50')).toBe(true)
  })

  /**
   * New tokens whose light and dark values differ replaced `raw dark:raw` pairs.
   * The old `dark:` class won the cascade in dark mode (specificity 0,2,0) over
   * hover/focus/group-hover and over other plain classes, and survived
   * tailwind-merge overrides. A lone plain token class loses all of that, so
   * every non-`dark:` usage must sit next to its `dark:` copy on the same line.
   */
  it('pairs every plain usage with dark:<same class>', () => {
    const { light, dark } = DESIGN_TOKENS.colors
    const flipping = (Object.keys(light) as Array<keyof typeof light>)
      .filter((k) => !CORE_TOKENS.has(k) && !SOCIAL_COLORS.includes(k) && light[k] !== dark[k])
      .map(colorKebab)
      .sort((a, b) => b.length - a.length)
    const pattern = new RegExp(
      String.raw`(?<![\w:/-])((?:[\w-]+:)*(?:bg|text|border|from|via|to|shadow|ring|fill)-(?:${flipping.join('|')})(?:\/\d+)?)(?![\w/-])`,
      'g',
    )
    const hits: string[] = []
    for (const file of sources) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        for (const m of line.matchAll(pattern)) {
          const cls = m[1]
          if (cls.startsWith('dark:') || cls.includes(':dark:')) continue
          if (!hasToken(line, `dark:${cls}`)) hits.push(`${relative(root, file)}:${i + 1} ${cls}`)
        }
      })
    }
    expect(hits).toEqual([])
  })
})

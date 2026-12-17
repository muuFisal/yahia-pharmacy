import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ALPHA_CAPABLE_COLORS, DESIGN_TOKENS, SOCIAL_COLORS, colorKebab } from '../theme/tokens'

const root = process.cwd()

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return name === 'locales' ? [] : walk(full)
    return name.endsWith('.tsx') ? [full] : []
  })

const EXCLUDED = ['ProductsPage.tsx']
const sources = walk(join(root, 'src')).filter(
  (f) => !f.endsWith('.test.tsx') && !EXCLUDED.some((e) => f.endsWith(e)),
)

const RULES: Record<string, RegExp> = {
  'raw Tailwind palette color':
    /\b(?:bg|text|border|from|to|via|ring|fill|stroke|divide|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/,
  'arbitrary hex class': /\[#[0-9a-fA-F]{3,8}\]/,
  'hex literal': /#[0-9a-fA-F]{6}\b/,
  'arbitrary px font size': /\btext-\[\d+px\]/,
}

describe('no raw colors in .tsx', () => {
  it.each(Object.entries(RULES))('has no %s', (_name, pattern) => {
    const hits: string[] = []
    for (const file of sources) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        if (pattern.test(line)) hits.push(`${relative(root, file)}:${i + 1}`)
      })
    }
    expect(hits).toEqual([])
  })
})

/**
 * Opacity modifiers on non-alpha tokens (plain `var()` in tailwind.config.js)
 * generate no CSS. These pre-existing usages are kept dead on purpose so the
 * approved look does not change; reviving them is a separate design decision.
 * Any NEW `<non-alpha token>/<NN>` usage fails: use an alpha-capable token or
 * a baked translucent token from src/theme/tokens.ts instead.
 */
const KNOWN_DEAD_MODIFIERS = new Set([
  'bg-error/10',
  'bg-error/20',
  'bg-error/90',
  'bg-outline-variant/20',
  'bg-outline-variant/30',
  'bg-primary-container/15',
  'bg-primary-container/20',
  'bg-primary-container/25',
  'bg-primary/0',
  'bg-primary/10',
  'bg-primary/15',
  'bg-primary/20',
  'bg-primary/4',
  'bg-primary/40',
  'bg-primary/5',
  'bg-primary/70',
  'bg-primary/8',
  'bg-secondary/10',
  'bg-secondary/20',
  'bg-surface-container-high/40',
  'bg-surface-container-high/60',
  'bg-surface-container-low/40',
  'bg-surface-container-low/80',
  'bg-surface-container/30',
  'bg-surface/60',
  'bg-surface/80',
  'bg-surface/85',
  'bg-surface/90',
  'bg-surface/95',
  'border-error/20',
  'border-outline-variant/10',
  'border-outline-variant/15',
  'border-outline-variant/20',
  'border-outline-variant/30',
  'border-primary-container/20',
  'border-primary-container/30',
  'border-primary/10',
  'border-primary/20',
  'border-primary/25',
  'border-primary/30',
  'border-primary/40',
  'border-primary/45',
  'border-primary/50',
  'border-secondary/20',
  'from-primary/10',
  'from-primary/5',
  'from-secondary/5',
  'ring-error/10',
  'ring-primary-container/10',
  'ring-primary/10',
  'ring-primary/20',
  'shadow-error/15',
  'shadow-error/30',
  'shadow-primary-container/10',
  'shadow-primary-container/15',
  'shadow-primary/10',
  'shadow-primary/15',
  'shadow-primary/20',
  'shadow-primary/25',
  'shadow-primary/30',
  'shadow-primary/35',
  'shadow-primary/40',
  'shadow-primary/5',
  'shadow-secondary/20',
  'shadow-secondary/30',
  'text-on-surface-variant/30',
  'text-on-surface-variant/40',
  'text-on-surface-variant/50',
  'text-on-surface-variant/60',
  'text-on-surface-variant/70',
  'to-primary/80',
  'via-primary/5',
])

describe('no new dead opacity modifiers', () => {
  it('only uses <token>/<NN> on alpha-capable tokens (or known pre-existing usages)', () => {
    const nonAlpha = Object.keys(DESIGN_TOKENS.colors.light)
      .filter((k) => !(ALPHA_CAPABLE_COLORS as readonly string[]).includes(k))
      .map(colorKebab)
      .sort((a, b) => b.length - a.length)
    const pattern = new RegExp(
      String.raw`(?<![\w-])(?:bg|text|border(?:-[xytblrse])?|from|via|to|ring|shadow|fill|stroke|divide|outline|placeholder|decoration|caret|accent)-(?:${nonAlpha.join('|')})\/\d+(?![\w/-])`,
      'g',
    )
    const hits: string[] = []
    for (const file of walk(join(root, 'src'))) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        for (const m of line.matchAll(pattern)) {
          if (!KNOWN_DEAD_MODIFIERS.has(m[0])) hits.push(`${relative(root, file)}:${i + 1} ${m[0]}`)
        }
      })
    }
    expect(hits).toEqual([])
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

describe('theme-flipping tokens keep their dark: copy', () => {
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
          if (!line.includes(`dark:${cls}`)) hits.push(`${relative(root, file)}:${i + 1} ${cls}`)
        }
      })
    }
    expect(hits).toEqual([])
  })
})

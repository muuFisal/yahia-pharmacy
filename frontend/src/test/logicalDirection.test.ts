import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return name === 'locales' ? [] : walk(full)
    return name.endsWith('.tsx') ? [full] : []
  })

const EXCLUDED: string[] = []
const sources = walk(join(root, 'src')).filter(
  (f) => !f.endsWith('.test.tsx') && !EXCLUDED.some((e) => f.endsWith(e)),
)

// A class token starts the string, follows whitespace / a quote / a variant colon, or is a negative
// utility (`-right-4`): `scroll-ml-2` or `inset-x-...` are not matches, `-right-4` and `md:-ml-2` are.
const TOKEN_START = "(?:(?<![\\w-])|(?<=(?:^|[\\s'\"`:])-))"

const RULES: Record<string, RegExp> = {
  'physical margin/padding/position utility': new RegExp(`${TOKEN_START}(?:ml|mr|pl|pr|left|right)-(?:\\d|px|auto|\\[)`),
  'physical text alignment': /\btext-(?:left|right)\b/,
  'physical rounded corner': /\brounded-(?:l|r|tl|tr|bl|br)(?:-|\b)/,
  'physical border side': new RegExp(`${TOKEN_START}border-(?:l|r)(?:-|(?![\\w-]))`),
  'physical float / clear': /\b(?:float|clear)-(?:left|right)\b/,
  'physical inline style': /\b(?:margin|padding|border)(?:Left|Right)\b|\bstyle=\{\{[^}]*\b(?:left|right):/,
  'isRTL class ternary with physical utility':
    /isRTL\s*\?\s*['"`][^'"`]*\b(?:ml|mr|pl|pr|left|right)-/,
  'isRTL justifyContent style': /justifyContent:\s*isRTL/,
}

// Tailwind 4's `space-x-*` / `divide-x-*` use margin-inline / border-inline, so they mirror by
// themselves and are not listed above.

/**
 * Lines that stay physical on purpose: the previous code put them on the SAME
 * physical side in ar and en, so mirroring them would change the approved look.
 * A line is allowed when it lives in `file` and contains `includes`.
 */
const PHYSICAL_ON_PURPOSE: { file: string; includes: string; reason: string }[] = [
  {
    file: 'components/ui/Switch/Switch.tsx',
    includes: "'absolute top-1 left-1 w-5",
    reason: 'thumb starts left and travels right (translate-x-5) in both directions',
  },
  {
    file: 'components/ui/Toast/ToastProvider.tsx',
    includes: 'fixed bottom-6 left-1/2 -translate-x-1/2',
    reason: 'horizontal centering; start-1/2 would break -translate-x-1/2 in RTL',
  },
  {
    file: 'features/dashboard/auth/components/AuthShell.tsx',
    includes: 'absolute top-[-10%] right-[-5%]',
    reason: 'decorative blob, same corner in ar/en',
  },
  {
    file: 'features/dashboard/auth/components/AuthShell.tsx',
    includes: 'absolute bottom-[-10%] left-[-5%]',
    reason: 'decorative blob, same corner in ar/en',
  },
  {
    file: 'pages/errors/NotFoundPage.tsx',
    includes: 'absolute top-1/4 left-1/4',
    reason: 'decorative blob, same side in ar/en',
  },
  {
    file: 'pages/errors/NotFoundPage.tsx',
    includes: 'absolute bottom-1/4 right-1/4',
    reason: 'decorative blob, same side in ar/en',
  },
  {
    file: 'pages/errors/NotFoundPage.tsx',
    includes: 'absolute -top-4 -right-4',
    reason: 'decorative badge on the 404 digits, same corner in ar/en (approved look)',
  },
  {
    file: 'components/ui/RichTextEditor/RichTextEditor.tsx',
    includes: 'absolute top-full left-0 z-35',
    reason: 'colour palettes anchored to the left edge of their button in both directions',
  },
  {
    file: 'components/ui/RichTextEditor/RichTextEditor.tsx',
    includes: "dir === 'rtl' ? 'right-4 text-right' : 'left-4 text-left'",
    reason: "placeholder follows the editor's own `dir` prop (default auto = left), not the page direction",
  },
]

/**
 * The allow-listed fragment is cut out of the line before the rule runs again, so an allowed blob
 * cannot hide a second, unrelated physical utility on the same line.
 */
const stripAllowed = (rel: string, line: string): string =>
  PHYSICAL_ON_PURPOSE.filter((a) => rel.endsWith(a.file)).reduce(
    (rest, a) => rest.split(a.includes).join(' '),
    line,
  )

describe('logical direction utilities in .tsx', () => {
  it.each(Object.entries(RULES))('has no %s', (_name, pattern) => {
    const hits: string[] = []
    for (const file of sources) {
      const rel = relative(root, file).replace(/\\/g, '/')
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        if (pattern.test(stripAllowed(rel, line))) {
          hits.push(`${rel}:${i + 1}: ${line.trim()}`)
        }
      })
    }
    expect(hits).toEqual([])
  })

  it('has no multi-line isRTL ternary picking a physical utility', () => {
    const multiLine = /isRTL\s*\?\s*['"`][^'"`]*\b(?:ml|mr|pl|pr|left|right)-|isRTL\s*\?[^:;]*?:\s*['"`][^'"`]*\b(?:ml|mr|pl|pr|left|right)-/g
    const hits: string[] = []
    for (const file of sources) {
      const rel = relative(root, file).replace(/\\/g, '/')
      const text = readFileSync(file, 'utf8')
      for (const match of text.matchAll(multiLine)) {
        if (!match[0].includes('\n')) continue // single-line ternaries are covered above
        const line = text.slice(0, match.index).split('\n').length
        hits.push(`${rel}:${line}: ${match[0].replace(/\s+/g, ' ')}`)
      }
    }
    expect(hits).toEqual([])
  })

  it('catches the shapes the line rules used to miss', () => {
    const physical = RULES['physical margin/padding/position utility']
    expect(physical.test('absolute -top-4 -right-4 w-12')).toBe(true)
    expect(physical.test('md:-ml-2')).toBe(true)
    expect(physical.test('scroll-ml-2 inset-x-0 -end-4')).toBe(false)
    expect(RULES['physical border side'].test('border-l-2 border-primary')).toBe(true)
    expect(RULES['physical border side'].test('border-r border-outline')).toBe(true)
    expect(RULES['physical border side'].test('border-e border-x-2 border-light-sm')).toBe(false)
    expect(RULES['physical float / clear'].test('float-right')).toBe(true)
    expect(RULES['physical inline style'].test('style={{ marginLeft: 4 }}')).toBe(true)
    expect(RULES['physical inline style'].test('style={{ left: 0 }}')).toBe(true)
    expect(stripAllowed('src/pages/errors/NotFoundPage.tsx', 'absolute top-1/4 left-1/4 ml-2')).toContain('ml-2')
  })
})

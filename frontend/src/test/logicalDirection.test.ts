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

const EXCLUDED = ['ProductsPage.tsx']
const sources = walk(join(root, 'src')).filter(
  (f) => !f.endsWith('.test.tsx') && !EXCLUDED.some((e) => f.endsWith(e)),
)

const RULES: Record<string, RegExp> = {
  'physical margin/padding/position utility': /(?<![\w-])(?:ml|mr|pl|pr|left|right)-(?:\d|px|auto|\[)/,
  'physical text alignment': /\btext-(?:left|right)\b/,
  'physical rounded corner': /\brounded-(?:l|r|tl|tr|bl|br)(?:-|\b)/,
  'isRTL class ternary with physical utility':
    /isRTL\s*\?\s*['"`][^'"`]*\b(?:ml|mr|pl|pr|left|right)-/,
  'isRTL justifyContent style': /justifyContent:\s*isRTL/,
}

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

const isAllowed = (rel: string, line: string): boolean =>
  PHYSICAL_ON_PURPOSE.some((a) => rel.endsWith(a.file) && line.includes(a.includes))

describe('logical direction utilities in .tsx', () => {
  it.each(Object.entries(RULES))('has no %s', (_name, pattern) => {
    const hits: string[] = []
    for (const file of sources) {
      const rel = relative(root, file).replace(/\\/g, '/')
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        if (pattern.test(line) && !isAllowed(rel, line)) {
          hits.push(`${rel}:${i + 1}: ${line.trim()}`)
        }
      })
    }
    expect(hits).toEqual([])
  })
})

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DESIGN_TOKENS } from '../theme/tokens'
import { renderTokensCss, TOKENS_CSS_HEADER } from '../theme/tokensCss'

describe('design tokens', () => {
  it('tokens.css is up to date (run npm run tokens:generate)', () => {
    const css = readFileSync(join(process.cwd(), 'src', 'theme', 'tokens.css'), 'utf8')
    expect(css.replace(/\r\n/g, '\n')).toBe(renderTokensCss())
    expect(css.startsWith(TOKENS_CSS_HEADER)).toBe(true)
  })

  it('light and dark define the same color keys', () => {
    expect(Object.keys(DESIGN_TOKENS.colors.dark).sort()).toEqual(
      Object.keys(DESIGN_TOKENS.colors.light).sort(),
    )
  })

  it('defines every baked translucent token in both the light @theme block and .dark', () => {
    const css = readFileSync(join(process.cwd(), 'src', 'theme', 'tokens.css'), 'utf8')
    const block = (selector: string): Map<string, string> => {
      const body = css.split(`${selector} {`)[1]?.split('}')[0] ?? ''
      return new Map([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]))
    }
    // Tailwind 4: the light values are the `@theme static` variables, `:root` adds `--primary-rgb`.
    const root = new Map([...block('@theme static'), ...block(':root')])
    const dark = block('.dark')
    const translucent = [...root, ...dark]
      .filter(([, value]) => value.includes('color-mix('))
      .map(([name]) => name)
    expect(translucent.length).toBeGreaterThan(0)
    const missing = [...new Set(translucent)].filter((name) => !root.has(name) || !dark.has(name))
    expect(missing).toEqual([])
    expect([...root.keys()].sort()).toEqual([...dark.keys()].sort())
  })

  it('ships only Cairo, Tajawal and Inter', () => {
    expect(DESIGN_TOKENS.fonts.map((f) => f.id)).toEqual(['cairo', 'tajawal', 'inter'])
  })
})

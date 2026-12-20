import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

type Json = { [key: string]: Json | string }

const root = process.cwd()
const localesDir = join(root, 'src', 'locales')

const flatten = (obj: Json, prefix = ''): Record<string, string> => {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k
    if (typeof v === 'string') out[path] = v
    else Object.assign(out, flatten(v, path))
  }
  return out
}

const load = (lang: string, file: string): Record<string, string> =>
  flatten(JSON.parse(readFileSync(join(localesDir, lang, file), 'utf8')) as Json)

describe('i18n parity', () => {
  const files = readdirSync(join(localesDir, 'ar')).filter((f) => f.endsWith('.json'))

  it.each(files)('%s has identical keys in ar and en and no empty values', (file) => {
    const ar = load('ar', file)
    const en = load('en', file)
    // CLDR plural forms differ per language (ar has six, en two): compare the base keys.
    const base = (flat: Record<string, string>): string[] =>
      [...new Set(Object.keys(flat).map((k) => k.replace(/_(?:zero|one|two|few|many|other)$/, '')))].sort()
    expect(base(en)).toEqual(base(ar))
    const empty = [...Object.entries(ar), ...Object.entries(en)].filter(([, v]) => v.trim() === '')
    expect(empty).toEqual([])
  })
})

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return name === 'locales' ? [] : walk(full)
    return /\.(ts|tsx)$/.test(name) ? [full] : []
  })

const EXCLUDED: string[] = []
const sources = walk(join(root, 'src')).filter(
  (f) => !/\.test\.(ts|tsx)$/.test(f) && !EXCLUDED.some((e) => f.endsWith(e)),
)

const ARABIC = /[\u0600-\u06FF]/
// A string literal as the 2nd argument of t( ... ); object options are not flagged.
const LITERAL_FALLBACK = /\bt\(\s*(?:'[^']*'|"[^"]*"|`[^`]*`|[\w.]+)\s*,\s*['"`]/

const stripComment = (line: string): string => {
  const trimmed = line.trim()
  if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return ''
  return line.replace(/\s\/\/.*$/, '').replace(/\{\/\*.*?\*\/\}/g, '')
}

describe('source literals', () => {
  it('has no Arabic literals outside excluded files', () => {
    const hits: string[] = []
    for (const file of sources) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        if (ARABIC.test(stripComment(line))) hits.push(`${relative(root, file)}:${i + 1}`)
      })
    }
    expect(hits).toEqual([])
  })

  it('has no literal fallbacks in t() calls', () => {
    const hits: string[] = []
    for (const file of sources) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        if (LITERAL_FALLBACK.test(stripComment(line))) hits.push(`${relative(root, file)}:${i + 1}`)
      })
    }
    expect(hits).toEqual([])
  })

  it('has no inline language string choices', () => {
    const hits: string[] = []
    const choice = /\b(isArabic|isEn|isAr)\s*\?\s*['"`]/
    for (const file of sources) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        if (choice.test(stripComment(line))) hits.push(`${relative(root, file)}:${i + 1}`)
      })
    }
    expect(hits).toEqual([])
  })

  it('has no literal Latin text in aria-label, title, alt or placeholder attributes', () => {
    // 1) String-literal attribute: aria-label="Close" / title='Hi'
    const literalAttr = /\b(aria-label|title|alt|placeholder)=(?:"([^"]*)"|'([^']*)')/g
    // 2) Expression attribute (balanced braces) holding a quoted literal once t(...) calls and
    //    comparison operands are removed:  aria-label={open ? 'Hide' : t('x')}
    const exprStart = /\b(?:aria-label|title|alt|placeholder)=\{/g
    const tCall = /\bt\((?:[^()]|\((?:[^()])*\))*\)/g
    const comparison = /[=!]==?\s*(['"`])[^'"`]*\1/g
    const quoted = /(['"`])([^'"`]*)\1/g
    const balanced = (text: string, from: number): string => {
      let depth = 1
      let j = from
      for (; j < text.length && depth > 0; j++) {
        if (text[j] === '{') depth++
        else if (text[j] === '}') depth--
      }
      return text.slice(from, j - 1)
    }
    const LATIN = /[A-Za-z]/
    // Brand names are not translated; example emails / URLs are format hints, not prose.
    const BRANDS = new Set(['Facebook', 'WhatsApp', 'Instagram', 'TikTok', 'X', 'X / Twitter', 'LinkedIn', 'YouTube'])
    const allowed = (v: string): boolean => BRANDS.has(v) || (!/\s/.test(v) && (v.includes('@') || v.includes('://')))

    const hits: string[] = []
    for (const file of sources.filter((f) => f.endsWith('.tsx'))) {
      readFileSync(file, 'utf8').split('\n').forEach((raw, i) => {
        const line = stripComment(raw)
        const where = `${relative(root, file)}:${i + 1}`
        for (const m of line.matchAll(literalAttr)) {
          const v = m[2] ?? m[3] ?? ''
          if (LATIN.test(v) && !allowed(v)) hits.push(`${where} ${m[0]}`)
        }
        for (const m of line.matchAll(exprStart)) {
          const expr = balanced(line, (m.index ?? 0) + m[0].length)
          const rest = expr.replace(tCall, '').replace(comparison, '')
          for (const q of rest.matchAll(quoted)) {
            if (LATIN.test(q[2]) && !allowed(q[2])) hits.push(`${where} ${m[0]}${expr}}`)
          }
        }
      })
    }
    expect(hits).toEqual([])
  })
})

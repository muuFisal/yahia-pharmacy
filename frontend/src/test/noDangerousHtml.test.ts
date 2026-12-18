import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return walk(full)
    return /\.(ts|tsx)$/.test(name) ? [full] : []
  })

const ALLOWED = ['components/shared/SafeHtml.tsx']

describe('dangerouslySetInnerHTML', () => {
  it('is only used by SafeHtml', () => {
    const hits = walk(join(root, 'src'))
      .filter((f) => !/\.test\.(ts|tsx)$/.test(f))
      .map((f) => relative(root, f).split('\\').join('/'))
      .filter((f) => !ALLOWED.some((a) => f.endsWith(a)))
      .filter((f) => readFileSync(join(root, f), 'utf8').includes('dangerouslySetInnerHTML'))
    expect(hits).toEqual([])
  })
})

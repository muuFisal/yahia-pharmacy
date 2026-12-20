import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The text colour on a brand surface is derived from the client's primary (`--color-on-primary`, white or
 * near-black by WCAG contrast). A class string that paints a brand background must therefore never hardcode
 * white text / borders / fills: use `text-on-primary` (or the `on-primary-*` tint tokens) instead.
 */
const root = join(process.cwd(), 'src')
const BRAND_BG = /(?:^|\s)(?:[a-z-]+:)*(?:bg-primary|from-primary)(?=\s|$)/
const WHITE = /(?:^|\s)(?:[a-z-]+:)*(?:text-white|border-white|fill-white|bg-white\/\d+)(?=[\s/]|$)/

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return files(path)
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
  })
}

describe('no hardcoded white on brand surfaces', () => {
  it('never combines a primary background with white text, borders or fills in one class string', () => {
    const hits: string[] = []
    for (const file of files(root)) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        for (const [, literal] of line.matchAll(/["'`]([^"'`]*)["'`]/g)) {
          if (BRAND_BG.test(literal) && WHITE.test(literal)) hits.push(`${relative(root, file)}:${i + 1}`)
        }
      })
    }
    expect(hits).toEqual([])
  })
})

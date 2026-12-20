import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The text colour on a brand surface is derived from the client's primary (`--color-on-primary`, white or
 * near-black by WCAG contrast; likewise on-secondary(-container) and on-error). A class string that paints such a
 * fill must therefore never hardcode white text / borders / fills: use the matching `text-on-*` token (or the
 * `on-primary-*` tint tokens) instead.
 */
const root = join(process.cwd(), 'src')
const BRAND_BG = /(?:^|\s)(?:[a-z-]+:)*(?:bg-primary|bg-primary-container|from-primary|from-primary-container|bg-secondary|bg-secondary-container|bg-error)(?=\s|$)/
const WHITE = /(?:^|\s)(?:[a-z-]+:)*(?:text-white|border-white|fill-white|bg-white\/\d+)(?=[\s/]|$)/

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return files(path)
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
  })
}

/** A brand colour gradient (any stop on primary / primary-container) under on-primary text. */
const BRAND_GRADIENT = /(?:^|\s)(?:[a-z-]+:)*(?:from|via|to)-primary(?:-container)?(?=[\s/]|$)/
const ON_PRIMARY_TEXT = /(?:^|\s)(?:[a-z-]+:)*text-on-primary(?:-container)?(?=\s|$)/

const classStrings = (): Array<{ where: string; literal: string }> =>
  files(root).flatMap((file) =>
    readFileSync(file, 'utf8').split('\n').flatMap((line, i) =>
      [...line.matchAll(/["'`]([^"'`]*)["'`]/g)].map(([, literal]) => ({ where: `${relative(root, file)}:${i + 1}`, literal })),
    ),
  )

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

  it('never puts on-primary text on a brand colour gradient (one on-colour cannot clear AA at both stops): solid bg-primary + brand-sheen instead', () => {
    const hits = classStrings()
      .filter(({ literal }) => BRAND_GRADIENT.test(literal) && ON_PRIMARY_TEXT.test(literal))
      .map(({ where }) => where)
    expect(hits).toEqual([])
  })
})

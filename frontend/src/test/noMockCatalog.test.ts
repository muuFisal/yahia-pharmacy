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

// The mock catalog module and its exported constants must stay gone (the dashboard icon list is unrelated).
const MOCK = /pharmacyData|PHARMACY_(CATEGORIES|OFFERS|REGULAR_PRODUCTS|PRODUCTS)\b|PharmacyProduct|PharmacyCategory/

describe('no mock catalog', () => {
  it('has no reference to the pharmacy mock data anywhere in src', () => {
    const hits: string[] = []
    for (const file of walk(join(root, 'src'))) {
      if (file.endsWith('noMockCatalog.test.ts')) continue
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        if (MOCK.test(line)) hits.push(`${relative(root, file)}:${i + 1}`)
      })
    }
    expect(hits).toEqual([])
  })
})

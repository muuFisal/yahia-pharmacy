import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HOME_SECTION_KEYS } from '@/app/context'

describe('home section keys', () => {
  it('are the single literal list, in the default storefront order', () => {
    expect(HOME_SECTION_KEYS).toEqual([
      'hero', 'categories_section', 'offers_section', 'prescription_banner', 'products_section', 'about', 'trust_features',
    ])
  })

  it('match the backend SettingDefinitions::HOME_SECTIONS exactly', () => {
    const php = readFileSync(join(process.cwd(), '../backend/app/Settings/SettingDefinitions.php'), 'utf8')
    const match = php.match(/const HOME_SECTIONS = \[([^\]]*)\];/)
    expect(match).not.toBeNull()
    const backend = [...(match?.[1] ?? '').matchAll(/'([a-z_]+)'/g)].map((m) => m[1])
    expect([...HOME_SECTION_KEYS]).toEqual(backend)
  })
})

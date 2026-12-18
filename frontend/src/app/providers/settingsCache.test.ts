import { beforeEach, describe, expect, it } from 'vitest'
import { isCacheFresh, purgeLegacySettings, readCachedSettings, writeCachedSettings } from './settingsCache'

beforeEach(() => localStorage.clear())

describe('settingsCache versioning', () => {
  it('ignores and removes legacy-key entries', () => {
    localStorage.setItem('storefront_settings:ar', JSON.stringify({ brandName: 'Old' }))
    localStorage.setItem('storefront_settings_timestamp:ar', String(Date.now()))
    expect(readCachedSettings('ar')).toBeNull()
    expect(isCacheFresh('ar', Date.now())).toBe(false)
    purgeLegacySettings()
    expect(localStorage.getItem('storefront_settings:ar')).toBeNull()
    expect(localStorage.getItem('storefront_settings_timestamp:ar')).toBeNull()
  })

  it('uses a v2 entry and leaves it alone when purging', () => {
    const now = Date.now()
    writeCachedSettings('en', { brandName: 'New' }, now)
    purgeLegacySettings()
    expect(readCachedSettings('en')?.brandName).toBe('New')
    expect(isCacheFresh('en', now)).toBe(true)
  })
})

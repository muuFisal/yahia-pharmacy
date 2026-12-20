import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearCachedSettings,
  isCacheFresh,
  purgeLegacySettings,
  readCachedOrdersWhatsappPhone,
  readCachedSettings,
  settingsKey,
  writeCachedSettings,
} from './settingsCache'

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

  it('ignores and removes v2 entries (they lack the navigation and messaging groups)', () => {
    localStorage.setItem('storefront_settings_v2:ar', JSON.stringify({ brandName: 'Old' }))
    localStorage.setItem('storefront_settings_timestamp_v2:ar', String(Date.now()))
    expect(readCachedSettings('ar')).toBeNull()
    expect(isCacheFresh('ar', Date.now())).toBe(false)
    purgeLegacySettings()
    expect(localStorage.getItem('storefront_settings_v2:ar')).toBeNull()
    expect(localStorage.getItem('storefront_settings_timestamp_v2:ar')).toBeNull()
  })

  it('ignores and removes v3 entries (they lack the privacy group)', () => {
    localStorage.setItem('storefront_settings_v3:ar', JSON.stringify({ brandName: 'Old' }))
    localStorage.setItem('storefront_settings_timestamp_v3:ar', String(Date.now()))
    expect(readCachedSettings('ar')).toBeNull()
    expect(isCacheFresh('ar', Date.now())).toBe(false)
    purgeLegacySettings()
    expect(localStorage.getItem('storefront_settings_v3:ar')).toBeNull()
    expect(localStorage.getItem('storefront_settings_timestamp_v3:ar')).toBeNull()
  })

  it('uses a current entry and leaves it alone when purging', () => {
    const now = Date.now()
    writeCachedSettings('en', { brandName: 'New' }, now)
    purgeLegacySettings()
    expect(readCachedSettings('en')?.brandName).toBe('New')
    expect(isCacheFresh('en', now)).toBe(true)
  })
})

describe('settingsCache storage safety', () => {
  const blocked = (): never => {
    throw new DOMException('blocked', 'SecurityError')
  }

  afterEach(() => vi.restoreAllMocks())

  it('treats a throwing getItem as a cache miss', () => {
    writeCachedSettings('ar', { brandName: 'Cached' }, Date.now())
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
    expect(readCachedSettings('ar')).toBeNull()
    expect(isCacheFresh('ar', Date.now())).toBe(false)
    expect(readCachedOrdersWhatsappPhone('ar')).toBeNull()
  })

  it('ignores a throwing setItem (quota or blocked storage)', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(() => writeCachedSettings('ar', { brandName: 'New' }, Date.now())).not.toThrow()
  })

  it('treats corrupt JSON as a miss and removes the entry', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    localStorage.setItem(settingsKey('ar'), '{not json')
    expect(readCachedSettings('ar')).toBeNull()
    expect(localStorage.getItem(settingsKey('ar'))).toBeNull()
  })

  it('clears and purges without throwing when storage access is blocked', () => {
    writeCachedSettings('ar', { brandName: 'Cached' }, Date.now())
    localStorage.setItem('storefront_settings_v3:ar', '{}')
    vi.spyOn(Storage.prototype, 'key').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked)
    expect(() => clearCachedSettings()).not.toThrow()
    expect(() => purgeLegacySettings()).not.toThrow()
  })
})

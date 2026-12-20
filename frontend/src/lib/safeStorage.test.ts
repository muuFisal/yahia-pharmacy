import { afterEach, describe, expect, it, vi } from 'vitest'
import { storageGet, storageKeys, storageRemove, storageSet } from './safeStorage'

const blocked = (): never => {
  throw new DOMException('blocked', 'SecurityError')
}

describe('safeStorage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    sessionStorage.clear()
  })

  it('reads, writes, lists and removes in local and session storage', () => {
    expect(storageSet('a', '1')).toBe(true)
    expect(storageSet('b', '2', 'session')).toBe(true)
    expect(storageGet('a')).toBe('1')
    expect(storageGet('b', 'session')).toBe('2')
    expect(storageKeys()).toEqual(['a'])
    storageRemove('a')
    expect(storageGet('a')).toBeNull()
  })

  it('degrades to nothing stored when every storage call throws', () => {
    localStorage.setItem('a', '1')
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'key').mockImplementation(blocked)
    expect(storageGet('a')).toBeNull()
    expect(storageSet('a', '1')).toBe(false)
    expect(() => storageRemove('a')).not.toThrow()
    expect(storageKeys()).toEqual([])
  })

  it('degrades when merely reading window.localStorage throws (sandboxed iframe)', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(blocked)
    expect(storageGet('a')).toBeNull()
    expect(storageSet('a', '1')).toBe(false)
    expect(storageKeys()).toEqual([])
  })
})

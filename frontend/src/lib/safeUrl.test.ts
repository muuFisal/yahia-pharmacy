import { describe, expect, it } from 'vitest'
import { safeExternalUrl, safeHttpsUrl } from './safeUrl'

describe('safeExternalUrl', () => {
  it('keeps http and https URLs', () => {
    expect(safeExternalUrl('https://facebook.com/x')).toBe('https://facebook.com/x')
    expect(safeExternalUrl('http://example.com')).toBe('http://example.com/')
  })
  it('returns the parsed URL, not the raw input (what was validated is what renders)', () => {
    expect(safeExternalUrl('  HTTPS://Example.COM/a b  ')).toBe('https://example.com/a%20b')
    expect(safeHttpsUrl('https://example.com\\evil')).toBe('https://example.com/evil')
  })
  it.each([['JavaScript:alert(1)'], ['data:text/html,<b>x</b>'], ['//evil.com'], [''], ['#'], [null], [undefined]])(
    'rejects %p',
    (v) => {
      expect(safeExternalUrl(v)).toBeNull()
    },
  )
})

describe('safeHttpsUrl', () => {
  it('keeps https only', () => {
    expect(safeHttpsUrl('https://facebook.com/x')).toBe('https://facebook.com/x')
    expect(safeHttpsUrl('http://facebook.com/x')).toBeNull()
    expect(safeHttpsUrl('javascript:alert(1)')).toBeNull()
    expect(safeHttpsUrl(null)).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'
import { safeExternalUrl } from './safeUrl'

describe('safeExternalUrl', () => {
  it('keeps http and https URLs', () => {
    expect(safeExternalUrl('https://facebook.com/x')).toBe('https://facebook.com/x')
    expect(safeExternalUrl('http://example.com')).toBe('http://example.com')
  })
  it.each([['JavaScript:alert(1)'], ['data:text/html,<b>x</b>'], ['//evil.com'], [''], ['#'], [null], [undefined]])(
    'rejects %p',
    (v) => {
      expect(safeExternalUrl(v)).toBeNull()
    },
  )
})

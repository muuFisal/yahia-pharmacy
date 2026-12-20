import { describe, expect, it } from 'vitest'
import { addCents, formatCents, multiplyCents, normalizeAmount, parseCents } from './cents'

describe('cents helpers', () => {
  it('parses decimal strings into integer cents', () => {
    expect(parseCents('19.99')).toBe(1999)
    expect(parseCents('5')).toBe(500)
    expect(parseCents('0.1')).toBe(10)
    expect(parseCents('abc')).toBeNull()
    expect(parseCents('1.234')).toBeNull()
  })

  it('rejects amounts that would exceed the safe integer range in cents', () => {
    // Backend parity: decimal(12,2) allows 10 whole digits, an 11th is refused like the server would.
    expect(parseCents('9999999999.99')).toBe(999999999999)
    expect(parseCents('99999999999.99')).toBeNull()
    expect(parseCents('9999999999999.99')).toBeNull()
    expect(parseCents('10000000000000')).toBeNull()
    expect(parseCents('99999999999999999999')).toBeNull()
  })

  it('normalizes Arabic-Indic digits', () => {
    expect(normalizeAmount('١٢٫٥٠')).toBe('12.50')
  })

  it('adds and multiplies exactly (0.1 + 0.2)', () => {
    expect(addCents(parseCents('0.1') ?? 0, parseCents('0.2') ?? 0)).toBe(30)
    expect(multiplyCents(1999, 3)).toBe(5997)
  })

  it('formats cents back to a two-decimal string', () => {
    expect(formatCents(30)).toBe('0.30')
    expect(formatCents(5997)).toBe('59.97')
    expect(formatCents(0)).toBe('0.00')
    expect(formatCents(100000)).toBe('1000.00')
  })
})

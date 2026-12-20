import { describe, expect, it } from 'vitest'
import { formatMoney } from './money'

describe('formatMoney', () => {
  it('drops trailing zeros and appends the currency label (en)', () => {
    expect(formatMoney('125.00', 'EGP', 'en')).toBe('125 EGP')
    expect(formatMoney('99.50', 'EGP', 'en')).toBe('99.5 EGP')
    expect(formatMoney('1250.25', 'EGP', 'en')).toBe('1,250.25 EGP')
  })

  it('uses the locale digits (ar) and never shows trailing zeros', () => {
    const out = formatMoney('125.00', 'ج.م', 'ar')
    const digits = new Intl.NumberFormat('ar', { maximumFractionDigits: 2 }).format(125)
    expect(out).toBe(`${digits} ج.م`)
    expect(out).not.toMatch(/[٫.,]٠|[.,]00/)
  })

  it('returns the raw amount for a non-numeric value instead of NaN', () => {
    expect(formatMoney('abc', 'EGP', 'en')).toBe('abc EGP')
  })
})

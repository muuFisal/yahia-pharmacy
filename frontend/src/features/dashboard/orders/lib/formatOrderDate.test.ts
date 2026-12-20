import { describe, expect, it } from 'vitest'
import { formatOrderDate } from './formatOrderDate'

// 22:30 UTC on Dec 20 is 00:30 on Dec 21 in Cairo (UTC+2 in winter).
const ISO = '2026-12-20T22:30:00Z'

describe('formatOrderDate', () => {
  it('shows the time in the business timezone from the settings', () => {
    expect(formatOrderDate(ISO, 'en', 'Africa/Cairo')).toMatch(/Dec 21, 2026/)
  })

  it('falls back to UTC (like the backend) when the setting is missing or invalid, never the browser zone', () => {
    expect(formatOrderDate(ISO, 'en')).toMatch(/Dec 20, 2026.*10:30/)
    expect(formatOrderDate(ISO, 'en', 'Not/AZone')).toMatch(/Dec 20, 2026.*10:30/)
  })

  it('returns a dash for an invalid date', () => {
    expect(formatOrderDate('nope', 'en', 'Africa/Cairo')).toBe('-')
  })
})

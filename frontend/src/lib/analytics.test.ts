import { afterEach, describe, expect, it } from 'vitest'
import { loadAnalytics, resetAnalyticsForTests } from './analytics'

afterEach(() => {
  document.head.querySelectorAll('script[src*="googletagmanager"]').forEach((s) => s.remove())
  resetAnalyticsForTests()
})

const scripts = () => document.head.querySelectorAll('script[src*="googletagmanager"]')

describe('loadAnalytics', () => {
  it('injects gtag once for a valid measurement id', () => {
    expect(loadAnalytics('G-ABC123')).toBe(true)
    expect(loadAnalytics('G-ABC123')).toBe(true)
    expect(scripts()).toHaveLength(1)
    expect(scripts()[0].getAttribute('src')).toContain('id=G-ABC123')
  })

  it.each(['', 'UA-123', 'g-abc', 'G-ABC"><script>', 'G-ABC 1'])('ignores %j', (id) => {
    expect(loadAnalytics(id)).toBe(false)
    expect(scripts()).toHaveLength(0)
  })
})

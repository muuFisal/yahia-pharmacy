import { afterEach, describe, expect, it } from 'vitest'
import {
  clearAnalyticsCookies,
  isAdminPath,
  loadAnalytics,
  resetAnalyticsForTests,
  setAnalyticsActive,
} from './analytics'

afterEach(() => {
  document.head.querySelectorAll('script[src*="googletagmanager"]').forEach((s) => s.remove())
  resetAnalyticsForTests()
  delete window.dataLayer
  window.history.replaceState(null, '', '/')
})

/** The queued gtag commands, as plain arrays. */
const commands = (): unknown[][] => (window.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>))
const consentCommands = () => commands().filter((c) => c[0] === 'consent')

const scripts = () => document.head.querySelectorAll('script[src*="googletagmanager"]')
const disableFlag = (id: string): unknown => (window as unknown as Record<string, unknown>)[`ga-disable-${id}`]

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

describe('analytics kill switch (ga-disable flag)', () => {
  it('is off after loading and on once deactivated', () => {
    loadAnalytics('G-ABC123')
    expect(disableFlag('G-ABC123')).toBe(false)
    setAnalyticsActive(false)
    expect(disableFlag('G-ABC123')).toBe(true)
    setAnalyticsActive(true)
    expect(disableFlag('G-ABC123')).toBe(false)
  })

  it('reads the live location, so a history navigation into the admin area sends nothing', () => {
    loadAnalytics('G-ABC123')
    window.history.pushState(null, '', '/admin/dashboard')
    // No React effect has run yet: GA reads the flag when it sends the hit.
    expect(disableFlag('G-ABC123')).toBe(true)
    window.history.pushState(null, '', '/products')
    expect(disableFlag('G-ABC123')).toBe(false)
    window.history.pushState(null, '', '/ADMIN/dashboard')
    expect(disableFlag('G-ABC123')).toBe(true)
  })
})

describe('Consent Mode', () => {
  it('queues default-denied for every storage before js/config, then grants analytics only', () => {
    loadAnalytics('G-ABC123')
    const names = commands().map((c) => `${String(c[0])}:${String(c[1])}`)
    expect(names.indexOf('consent:default')).toBe(0)
    expect(names.indexOf('consent:default')).toBeLessThan(names.indexOf('config:G-ABC123'))
    expect(consentCommands()[0][2]).toEqual({
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    })
    expect(consentCommands()[1]).toEqual(['consent', 'update', { analytics_storage: 'granted' }])
    expect(names.indexOf('consent:update')).toBeLessThan(names.indexOf('config:G-ABC123'))
  })

  it('sends update denied on deactivation and granted again on reactivation, once per change', () => {
    loadAnalytics('G-ABC123')
    setAnalyticsActive(false)
    setAnalyticsActive(false)
    setAnalyticsActive(true)
    expect(consentCommands().slice(2)).toEqual([
      ['consent', 'update', { analytics_storage: 'denied' }],
      ['consent', 'update', { analytics_storage: 'granted' }],
    ])
  })

  it('queues nothing when deactivated before anything was loaded', () => {
    setAnalyticsActive(false)
    expect(window.dataLayer).toBeUndefined()
  })
})

describe('isAdminPath', () => {
  it.each([
    ['/admin', true],
    ['/admin/login', true],
    ['/dashboard', true],
    ['/Admin', true],
    ['/ADMIN/dashboard', true],
    ['/Admin/accept-invitation', true],
    ['/DASHBOARD', true],
    ['/', false],
    ['/administer', false],
    ['/products/admin', false],
  ])('%s -> %s', (path, expected) => {
    expect(isAdminPath(path)).toBe(expected)
  })
})

describe('clearAnalyticsCookies', () => {
  it('expires the GA cookies and keeps the others', () => {
    document.cookie = '_ga=GA1.1.1; path=/'
    document.cookie = '_ga_ABC123=GS1.1; path=/'
    document.cookie = '_gcl_au=1.1.1; path=/'
    document.cookie = '_gac_UA123=1.1; path=/'
    document.cookie = 'theme=dark; path=/'
    clearAnalyticsCookies()
    expect(document.cookie).not.toMatch(/(^|;\s*)_g(a|cl|ac)/)
    expect(document.cookie).toContain('theme=dark')
    document.cookie = 'theme=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT'
  })
})

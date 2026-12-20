import { afterEach, describe, expect, it } from 'vitest'
import {
  CONSENT_STORAGE_KEY,
  analyticsAllowed,
  consentBannerAvailable,
  denyConsent,
  dismissConsentBanner,
  getConsentSnapshot,
  grantConsent,
  readConsent,
  reopenConsentBanner,
  resetConsentStoreForTests,
  writeConsent,
} from './consent'

afterEach(() => resetConsentStoreForTests())

describe('consent storage', () => {
  it('writes { value, at } JSON under consent_v1', () => {
    writeConsent('granted', new Date('2026-12-20T10:00:00.000Z'))
    expect(JSON.parse(localStorage.getItem(CONSENT_STORAGE_KEY) ?? '')).toEqual({
      value: 'granted',
      at: '2026-12-20T10:00:00.000Z',
    })
    expect(readConsent()).toEqual({ value: 'granted', at: '2026-12-20T10:00:00.000Z' })
  })

  it.each([
    ['not json', '{oops'],
    ['plain string', '"granted"'],
    ['bare value', 'granted'],
    ['unknown value', JSON.stringify({ value: 'yes', at: '2026-12-20T10:00:00.000Z' })],
    ['missing timestamp', JSON.stringify({ value: 'granted' })],
    ['bad timestamp', JSON.stringify({ value: 'granted', at: 'yesterday' })],
    ['array', JSON.stringify(['granted'])],
    ['null', 'null'],
  ])('treats a corrupt value (%s) as no consent', (_label, raw) => {
    localStorage.setItem(CONSENT_STORAGE_KEY, raw)
    expect(readConsent()).toBeNull()
    expect(getConsentSnapshot().consent).toBeNull()
  })

  it('grant and deny persist and update the snapshot', () => {
    grantConsent()
    expect(getConsentSnapshot().consent).toBe('granted')
    expect(readConsent()?.value).toBe('granted')
    denyConsent()
    expect(getConsentSnapshot().consent).toBe('denied')
    expect(readConsent()?.value).toBe('denied')
  })

  it('dismiss closes the banner for this visit only; reopen shows it again', () => {
    dismissConsentBanner()
    expect(getConsentSnapshot()).toMatchObject({ consent: null, dismissed: true, reopened: false })
    expect(localStorage.getItem(CONSENT_STORAGE_KEY)).toBeNull()
    reopenConsentBanner()
    expect(getConsentSnapshot().reopened).toBe(true)
    grantConsent()
    expect(getConsentSnapshot().reopened).toBe(false)
  })
})

describe('analyticsAllowed', () => {
  const on = { consentEnabled: true, text: 'We measure visits.' }
  const off = { consentEnabled: false, text: 'We measure visits.' }

  it('the banner needs consent enabled, copy AND a tracker id (no tracker, nothing to consent to)', () => {
    expect(consentBannerAvailable(on, 'G-ABC')).toBe(true)
    expect(consentBannerAvailable(on, undefined)).toBe(false)
    expect(consentBannerAvailable(on, '')).toBe(false)
    expect(consentBannerAvailable(on, '  ')).toBe(false)
    expect(consentBannerAvailable(off, 'G-ABC')).toBe(false)
    expect(consentBannerAvailable({ consentEnabled: true }, 'G-ABC')).toBe(false)
    expect(consentBannerAvailable(undefined, 'G-ABC')).toBe(false)
  })

  it('needs a measurement id', () => {
    expect(analyticsAllowed({ measurementId: undefined, privacy: on, consent: 'granted', pathname: '/' })).toBe(false)
  })

  it('needs consent when the banner is enabled', () => {
    expect(analyticsAllowed({ measurementId: 'G-ABC', privacy: on, consent: null, pathname: '/' })).toBe(false)
    expect(analyticsAllowed({ measurementId: 'G-ABC', privacy: on, consent: 'denied', pathname: '/' })).toBe(false)
    expect(analyticsAllowed({ measurementId: 'G-ABC', privacy: on, consent: 'granted', pathname: '/' })).toBe(true)
  })

  it('fails closed when the privacy group is unknown (offline or stale settings)', () => {
    expect(analyticsAllowed({ measurementId: 'G-ABC', privacy: undefined, consent: 'granted', pathname: '/' })).toBe(false)
  })

  it('never loads when the admin disabled consent, even after an earlier grant', () => {
    expect(analyticsAllowed({ measurementId: 'G-ABC', privacy: off, consent: null, pathname: '/' })).toBe(false)
    expect(analyticsAllowed({ measurementId: 'G-ABC', privacy: off, consent: 'granted', pathname: '/' })).toBe(false)
  })

  it('never loads when the banner copy is missing (no banner, no way to withdraw)', () => {
    expect(
      analyticsAllowed({ measurementId: 'G-ABC', privacy: { consentEnabled: true }, consent: 'granted', pathname: '/' }),
    ).toBe(false)
  })

  it.each(['/admin', '/admin/', '/admin/login', '/admin/dashboard/orders', '/dashboard', '/dashboard/x', '/Admin', '/ADMIN/dashboard',
    '/Admin/accept-invitation', '/DASHBOARD'])(
    'never allows the admin path %s',
    (pathname) => {
      expect(analyticsAllowed({ measurementId: 'G-ABC', privacy: on, consent: 'granted', pathname })).toBe(false)
    },
  )

  it('allows storefront paths that only look similar', () => {
    expect(analyticsAllowed({ measurementId: 'G-ABC', privacy: on, consent: 'granted', pathname: '/administer' })).toBe(true)
    expect(analyticsAllowed({ measurementId: 'G-ABC', privacy: on, consent: 'granted', pathname: '/products/admin' })).toBe(true)
  })
})

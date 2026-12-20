import { StrictMode } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { useNavigate } from 'react-router-dom'
import { renderWithProviders } from '../../../test/renderWithProviders'
import type { StorefrontSettings } from '../../../app/context'
import { resetAnalyticsForTests } from '../../../lib/analytics'
import { AnalyticsGate } from './AnalyticsGate'
import { ConsentBanner } from './ConsentBanner'
import { CONSENT_STORAGE_KEY, denyConsent, grantConsent, resetConsentStoreForTests } from './consent'

afterEach(() => {
  document.head.querySelectorAll('script[src*="googletagmanager"]').forEach((s) => s.remove())
  resetAnalyticsForTests()
  resetConsentStoreForTests()
  delete window.dataLayer
})

const ID = 'G-TEST123'
const gaScripts = () => document.head.querySelectorAll('script[src*="googletagmanager"]')
const disabled = (): unknown => (window as unknown as Record<string, unknown>)[`ga-disable-${ID}`]

const settings = (consentEnabled: boolean | undefined, measurementId: string | undefined = ID): StorefrontSettings => ({
  seo: { pages: {}, googleAnalyticsId: measurementId || undefined },
  privacy: consentEnabled === undefined ? undefined : { consentEnabled, text: 'We measure visits.' },
})

function GoTo({ to }: { to: string }) {
  const navigate = useNavigate()
  return <button type="button" onClick={() => navigate(to)}>go {to}</button>
}

describe('AnalyticsGate', () => {
  it('loads nothing before consent (no script, no dataLayer)', () => {
    renderWithProviders(<><AnalyticsGate /><ConsentBanner /></>, { language: 'en', settings: settings(true) })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(gaScripts()).toHaveLength(0)
    expect(window.dataLayer).toBeUndefined()
  })

  it('accepting in the banner loads the script', () => {
    renderWithProviders(<><AnalyticsGate /><ConsentBanner /></>, { language: 'en', settings: settings(true) })
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(gaScripts()).toHaveLength(1)
    expect(disabled()).toBe(false)
  })

  it('declining persists and never loads it, even after a reload', () => {
    const first = renderWithProviders(<><AnalyticsGate /><ConsentBanner /></>, { language: 'en', settings: settings(true) })
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }))
    first.unmount()
    resetConsentStoreForTests()
    renderWithProviders(<AnalyticsGate />, { language: 'en', settings: settings(true) })
    expect(JSON.parse(localStorage.getItem(CONSENT_STORAGE_KEY) ?? '{}').value).toBe('denied')
    expect(gaScripts()).toHaveLength(0)
  })

  it('withdrawing consent switches the loaded tag off and clears the GA cookies', () => {
    grantConsent()
    renderWithProviders(<AnalyticsGate />, { language: 'en', settings: settings(true) })
    expect(gaScripts()).toHaveLength(1)
    document.cookie = '_ga=GA1.1.1; path=/'
    act(() => denyConsent())
    expect(disabled()).toBe(true)
    expect(document.cookie).not.toMatch(/(^|;\s*)_ga=/)
  })

  it('never loads on an admin route, even with consent', () => {
    grantConsent()
    renderWithProviders(<AnalyticsGate />, { language: 'en', settings: settings(true), route: '/admin/dashboard' })
    expect(gaScripts()).toHaveLength(0)
  })

  it('stops tracking after a client-side navigation from the storefront to the admin', () => {
    grantConsent()
    renderWithProviders(<><AnalyticsGate /><GoTo to="/admin/dashboard" /></>, { language: 'en', settings: settings(true) })
    expect(gaScripts()).toHaveLength(1)
    expect(disabled()).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'go /admin/dashboard' }))
    expect(disabled()).toBe(true)
  })

  it('loads nothing and shows no banner without a measurement id (no tracker, nothing to consent to)', () => {
    grantConsent()
    renderWithProviders(<><AnalyticsGate /><ConsentBanner /></>, { language: 'en', settings: settings(true, '') })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(gaScripts()).toHaveLength(0)
  })

  it('fails closed when the privacy group is unknown', () => {
    renderWithProviders(<AnalyticsGate />, { language: 'en', settings: settings(undefined) })
    expect(gaScripts()).toHaveLength(0)
  })

  it('never loads when the admin disabled consent, even with an earlier grant', () => {
    grantConsent()
    renderWithProviders(<><AnalyticsGate /><ConsentBanner /></>, { language: 'en', settings: settings(false) })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(gaScripts()).toHaveLength(0)
    expect(window.dataLayer).toBeUndefined()
  })

  it('never loads when the banner copy is missing, even with an earlier grant', () => {
    grantConsent()
    renderWithProviders(<AnalyticsGate />, {
      language: 'en',
      settings: { seo: { pages: {}, googleAnalyticsId: ID }, privacy: { consentEnabled: true } },
    })
    expect(gaScripts()).toHaveLength(0)
  })

  it.each(['/Admin/dashboard', '/ADMIN/accept-invitation', '/DASHBOARD'])('never loads on the mixed-case admin route %s', (route) => {
    grantConsent()
    renderWithProviders(<AnalyticsGate />, { language: 'en', settings: settings(true), route })
    expect(gaScripts()).toHaveLength(0)
  })

  it('loads one script under StrictMode', () => {
    grantConsent()
    renderWithProviders(<StrictMode><AnalyticsGate /></StrictMode>, { language: 'en', settings: settings(true) })
    expect(gaScripts()).toHaveLength(1)
    expect(disabled()).toBe(false)
  })

  it('decline then navigation: no script, no dataLayer, no GA cookie', () => {
    // Seed GA cookies first so the cookie assertion below can actually fail (a decline must clear them).
    document.cookie = '_ga=GA1.1.123.456; path=/'
    document.cookie = '_gcl_au=1.1.789; path=/'
    expect(document.cookie).toMatch(/(^|;\s*)_ga=/)
    renderWithProviders(<><AnalyticsGate /><ConsentBanner /><GoTo to="/products" /></>, {
      language: 'en',
      settings: settings(true),
    })
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }))
    fireEvent.click(screen.getByRole('button', { name: 'go /products' }))
    expect(gaScripts()).toHaveLength(0)
    expect(window.dataLayer).toBeUndefined()
    expect(document.cookie).not.toMatch(/(^|;\s*)_g(a|id|cl|ac)/)
  })

  it('switches the old tag off when the measurement id changes mid-visit', () => {
    grantConsent()
    const view = renderWithProviders(<AnalyticsGate />, { language: 'en', settings: settings(true) })
    expect(disabled()).toBe(false)
    view.unmount() // same page, settings refreshed with another id

    renderWithProviders(<AnalyticsGate />, { language: 'en', settings: settings(true, 'G-OTHER999') })
    expect(gaScripts()).toHaveLength(1)
    expect(disabled()).toBe(true)
  })
})

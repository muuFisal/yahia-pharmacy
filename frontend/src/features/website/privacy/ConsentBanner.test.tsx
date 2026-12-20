import { afterEach, describe, expect, it } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../test/renderWithProviders'
import type { StorefrontSettings } from '../../../app/context'
import Footer from '../../../components/layout/Footer/Footer'
import { ConsentBanner } from './ConsentBanner'
import { CONSENT_OFFSET_VAR, CONSENT_STORAGE_KEY, reopenConsentBanner, resetConsentStoreForTests } from './consent'

afterEach(() => resetConsentStoreForTests())

// A tracker is configured (GA id): without one there is nothing to consent to and no banner (ruling R-2).
const privacy = (
  overrides: Partial<NonNullable<StorefrontSettings['privacy']>> = {},
  googleAnalyticsId: string | null = 'G-TEST123',
): StorefrontSettings => ({
  seo: { pages: {}, googleAnalyticsId: googleAnalyticsId ?? undefined },
  privacy: {
    consentEnabled: true,
    text: 'Copy from settings.',
    acceptLabel: 'Yes please',
    declineLabel: 'No thanks',
    policyPath: '/privacy',
    ...overrides,
  },
})

const stored = () => JSON.parse(localStorage.getItem(CONSENT_STORAGE_KEY) ?? 'null') as { value: string; at: string } | null

describe('ConsentBanner', () => {
  it('shows the settings copy as a non-modal dialog with a policy link', () => {
    renderWithProviders(<ConsentBanner />, { language: 'en', settings: privacy() })
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'false')
    expect(dialog).toHaveAccessibleName('Cookie preferences')
    expect(dialog).toHaveAccessibleDescription(/Copy from settings\./)
    expect(screen.getByRole('button', { name: 'Yes please' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'No thanks' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '/privacy')
  })

  it('is hidden when consent_enabled is false', () => {
    renderWithProviders(<ConsentBanner />, { language: 'en', settings: privacy({ consentEnabled: false }) })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('is hidden when the privacy group is missing', () => {
    renderWithProviders(<ConsentBanner />, { language: 'en', settings: null })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('is hidden when no tracker is configured (no GA id), even with consent enabled and copy written', () => {
    renderWithProviders(<ConsentBanner />, { language: 'en', settings: privacy({}, null) })
    expect(screen.queryByRole('dialog')).toBeNull()
    // Nothing published for the floating buttons either: they keep their normal place.
    expect(document.documentElement.style.getPropertyValue(CONSENT_OFFSET_VAR)).toBe('')
  })

  it('is hidden when the GA id is blank', () => {
    renderWithProviders(<ConsentBanner />, { language: 'en', settings: privacy({}, '   ') })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('is hidden when the consent text is missing (no invented copy)', () => {
    renderWithProviders(<ConsentBanner />, {
      language: 'ar',
      settings: { seo: { pages: {}, googleAnalyticsId: 'G-TEST123' }, privacy: { consentEnabled: true } },
    })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('falls back to interface labels for the buttons, and shows no link without a policy path', () => {
    renderWithProviders(<ConsentBanner />, {
      language: 'ar',
      settings: {
        seo: { pages: {}, googleAnalyticsId: 'G-TEST123' },
        privacy: { consentEnabled: true, text: 'نص من الإعدادات.' },
      },
    })
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription('نص من الإعدادات.')
    expect(screen.getByRole('button', { name: 'موافق' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'رفض' })).toBeInTheDocument()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('publishes its height for the floating buttons while visible, and clears it when closed', () => {
    renderWithProviders(<ConsentBanner />, { language: 'en', settings: privacy() })
    expect(document.documentElement.style.getPropertyValue(CONSENT_OFFSET_VAR)).toMatch(/^\d+px$/)
    fireEvent.click(screen.getByRole('button', { name: 'Yes please' }))
    expect(document.documentElement.style.getPropertyValue(CONSENT_OFFSET_VAR)).toBe('')
  })

  it('accept persists granted with a timestamp and closes', () => {
    renderWithProviders(<ConsentBanner />, { language: 'en', settings: privacy() })
    fireEvent.click(screen.getByRole('button', { name: 'Yes please' }))
    expect(stored()?.value).toBe('granted')
    expect(Number.isNaN(Date.parse(stored()?.at ?? ''))).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('decline persists denied and stays closed on the next visit', () => {
    const first = renderWithProviders(<ConsentBanner />, { language: 'en', settings: privacy() })
    fireEvent.click(screen.getByRole('button', { name: 'No thanks' }))
    expect(stored()?.value).toBe('denied')
    first.unmount()
    resetConsentStoreForTests() // a new visit: memory gone, storage kept
    renderWithProviders(<ConsentBanner />, { language: 'en', settings: privacy() })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('close and Escape dismiss without storing a choice', () => {
    renderWithProviders(<ConsentBanner />, { language: 'en', settings: privacy() })
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(stored()).toBeNull()
    act(() => reopenConsentBanner())
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(stored()).toBeNull()
  })

  it('the footer "manage cookies" control re-opens the banner after a choice and focuses it', () => {
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify({ value: 'granted', at: '2026-12-20T10:00:00.000Z' }))
    renderWithProviders(
      <>
        <ConsentBanner />
        <Footer />
      </>,
      { language: 'en', settings: privacy() },
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    const manage = screen.getByRole('button', { name: 'Manage cookies' })
    manage.focus()
    fireEvent.click(manage)
    const dialog = screen.getByRole('dialog')
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
    fireEvent.click(screen.getByRole('button', { name: 'No thanks' }))
    expect(stored()?.value).toBe('denied')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(manage)
  })

  it('the footer shows no "manage cookies" control when no tracker is configured', () => {
    renderWithProviders(<Footer />, { language: 'en', settings: privacy({}, null) })
    expect(screen.queryByRole('button', { name: 'Manage cookies' })).toBeNull()
  })

  it('the footer shows no "manage cookies" control when consent is disabled, has no copy, or is unknown', () => {
    const view = renderWithProviders(<Footer />, { language: 'en', settings: privacy({ consentEnabled: false }) })
    expect(screen.queryByRole('button', { name: 'Manage cookies' })).toBeNull()
    view.unmount()
    const noCopy = renderWithProviders(<Footer />, { language: 'en', settings: privacy({ text: undefined }) })
    expect(screen.queryByRole('button', { name: 'Manage cookies' })).toBeNull()
    noCopy.unmount()
    renderWithProviders(<Footer />, { language: 'en', settings: null })
    expect(screen.queryByRole('button', { name: 'Manage cookies' })).toBeNull()
  })
})

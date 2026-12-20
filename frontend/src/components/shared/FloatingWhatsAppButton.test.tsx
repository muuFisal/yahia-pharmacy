import { afterEach, describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../test/renderWithProviders'
import type { StorefrontSettings } from '../../app/context'
import { ConsentBanner } from '../../features/website/privacy/ConsentBanner'
import { resetConsentStoreForTests } from '../../features/website/privacy/consent'
import { FloatingWhatsAppButton } from './FloatingWhatsAppButton'

afterEach(() => resetConsentStoreForTests())

const settings = (googleAnalyticsId?: string): StorefrontSettings => ({
  ordersWhatsappPhone: '01099999999',
  messaging: { consultation: 'Hello {brand}', floatingLabel: 'Chat with us' },
  seo: { pages: {}, googleAnalyticsId },
  privacy: { consentEnabled: true, text: 'We measure visits.', acceptLabel: 'Yes please' },
})

const fab = (): HTMLElement => screen.getByRole('button', { name: 'Chat with us' }).parentElement as HTMLElement

describe('FloatingWhatsAppButton and the consent banner', () => {
  it('steps aside on small screens while the consent banner is open, so it never covers the hero CTA', () => {
    renderWithProviders(
      <>
        <ConsentBanner />
        <FloatingWhatsAppButton />
      </>,
      { language: 'en', settings: settings('G-TEST123') },
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(fab()).toHaveClass('max-sm:hidden')

    fireEvent.click(screen.getByRole('button', { name: 'Yes please' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fab()).not.toHaveClass('max-sm:hidden')
  })

  it('stays in place when there is no banner (no tracker configured)', () => {
    renderWithProviders(
      <>
        <ConsentBanner />
        <FloatingWhatsAppButton />
      </>,
      { language: 'en', settings: settings(undefined) },
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fab()).not.toHaveClass('max-sm:hidden')
  })
})

import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithProviders } from '../../../test/renderWithProviders'
import { mapStorefrontSettings } from '../../../features/website/settings/storefrontSettings.mapper'
import { DEVELOPER } from '../../../config/developer'
import Footer from './Footer'

const link = (label: string, type: string, href: string) => ({ label, type, value: href, href, icon: null })

const seeded = mapStorefrontSettings({
  identity: {
    brand_name_display: 'Acme Rx',
    short_description_display: 'Settings description',
    footer_credit_display: 'Credit from settings',
    logo_light_url: 'https://cdn.test/logo.png',
    logo_dark_url: 'https://cdn.test/logo-dark.png',
  },
  contact: { email: 'api@example.com', phones: ['01011111111'] },
  navigation: {
    footer_columns: {
      visible: true,
      items: [
        { title: 'Quick', links: [link('Start', 'route', '/'), link('Shop', 'route', '/products')] },
        { title: 'Help', links: [link('Privacy', 'page', '/privacy'), link('Partner', 'url', 'https://partner.example.org')] },
        { title: 'Empty', links: [] },
      ],
    },
  },
})

describe('Footer', () => {
  it('renders the settings columns in order and hides a column without links', () => {
    renderWithProviders(<Footer />, { language: 'en', settings: seeded })
    const help = screen.getByRole('navigation', { name: 'Help' })
    expect(within(help).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/privacy',
      'https://partner.example.org/', // the parsed (normalised) URL is what renders
    ])
    expect(within(screen.getByRole('navigation', { name: 'Quick' })).getAllByRole('link')).toHaveLength(2)
    expect(screen.queryByRole('navigation', { name: 'Empty' })).toBeNull()
    expect(screen.queryByText('Empty')).toBeNull()
  })

  it('opens external column links in a new tab with noopener', () => {
    renderWithProviders(<Footer />, { language: 'en', settings: seeded })
    const partner = screen.getByRole('link', { name: /Partner/ })
    expect(partner).toHaveAttribute('target', '_blank')
    expect(partner).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('renders social and map links over https only', () => {
    const { container } = renderWithProviders(<Footer />, {
      language: 'en',
      settings: {
        socialLinks: { facebook: 'http://facebook.com/acme', instagram: 'https://instagram.com/acme' },
        address: 'Main St',
        mapUrl: 'http://maps.example.org/x',
      },
    })
    const hrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href') ?? '')
    expect(hrefs).toContain('https://instagram.com/acme')
    expect(hrefs.filter((h) => h.startsWith('http:'))).toEqual([])
  })

  it('never links to the admin sign-in', () => {
    const { container } = renderWithProviders(<Footer />, { language: 'en', settings: seeded })
    expect(container.querySelector('a[href*="/admin"]')).toBeNull()
  })

  it('shows the description, credit and contact from the settings', () => {
    renderWithProviders(<Footer />, { language: 'en', settings: seeded })
    expect(screen.getByText('Settings description')).toBeInTheDocument()
    expect(screen.getByText('Credit from settings')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /api@example\.com/ })).toHaveAttribute('href', 'mailto:api@example.com')
  })

  it('uses the dark logo in dark mode', () => {
    renderWithProviders(<Footer />, { language: 'en', settings: seeded, theme: 'dark' })
    expect(screen.getByRole('img', { name: 'Test Pharmacy' })).toHaveAttribute('src', 'https://cdn.test/logo-dark.png')
  })

  it('renders only neutral structure without settings: no menu, description, contact, settings credit or client logo', () => {
    const { container } = renderWithProviders(<Footer />, { language: 'en', settings: null })
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull()
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByTestId('brand-mark-fallback')).toBeInTheDocument()
    expect(screen.queryByText('Contact Information')).toBeNull()
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/', DEVELOPER.url])
  })
})

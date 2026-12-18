import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithProviders } from '../../../test/renderWithProviders'

const envMock = vi.hoisted(() => ({ env: { API_BASE_URL: '', WHATSAPP_PHONE: '', CONTACT_EMAIL: '' } }))
vi.mock('../../../lib/env', () => ({ env: envMock.env, default: envMock.env }))

const api = vi.hoisted(() => ({ pageLinks: vi.fn() }))
vi.mock('../../../features/website/content/api/content.api', () => ({
  contentApi: { pageLinks: api.pageLinks, page: vi.fn(), faqs: vi.fn() },
}))

import Footer from './Footer'

describe('Footer contact email', () => {
  beforeEach(() => {
    envMock.env.CONTACT_EMAIL = ''
    api.pageLinks.mockReset()
    api.pageLinks.mockResolvedValue([])
  })

  it('prefers the backend contactEmail over the env fallback', () => {
    envMock.env.CONTACT_EMAIL = 'env@example.com'
    renderWithProviders(<Footer />, { settings: { contactEmail: 'api@example.com' } })
    expect(screen.getByRole('link', { name: /api@example\.com/ })).toHaveAttribute('href', 'mailto:api@example.com')
    expect(screen.queryByText('env@example.com')).toBeNull()
  })

  it('falls back to VITE_CONTACT_EMAIL', () => {
    envMock.env.CONTACT_EMAIL = 'env@example.com'
    renderWithProviders(<Footer />)
    expect(screen.getByRole('link', { name: /env@example\.com/ })).toHaveAttribute('href', 'mailto:env@example.com')
  })

  it('hides the email row when neither source exists', () => {
    const { container } = renderWithProviders(<Footer />)
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull()
  })
})

describe('Footer support links', () => {
  it('lists the published pages in API order, then the FAQ and contact links', async () => {
    api.pageLinks.mockResolvedValue([
      { slug: 'privacy-policy', title_display: 'Privacy policy', path: '/privacy' },
      { slug: 'about', title_display: 'About us', path: '/about' },
      { slug: 'delivery', title_display: 'Delivery', path: '/pages/delivery' },
    ])
    renderWithProviders(<Footer />, { language: 'en' })
    await screen.findByRole('link', { name: /Privacy policy/ })
    const column = screen.getByRole('heading', { name: 'Support & Help' }).parentElement as HTMLElement
    const hrefs = within(column).getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual(['/privacy', '/about', '/pages/delivery', '/faq', '/contact'])
  })

  it('still shows the FAQ and contact links when the pages request fails', async () => {
    api.pageLinks.mockRejectedValue(new Error('offline'))
    renderWithProviders(<Footer />, { language: 'en' })
    expect(await screen.findByRole('link', { name: /FAQ/ })).toHaveAttribute('href', '/faq')
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../../../test/renderWithProviders'

const envMock = vi.hoisted(() => ({ env: { API_BASE_URL: '', WHATSAPP_PHONE: '', CONTACT_EMAIL: '' } }))
vi.mock('../../../lib/env', () => ({ env: envMock.env, default: envMock.env }))

import Footer from './Footer'

describe('Footer contact email', () => {
  beforeEach(() => {
    envMock.env.CONTACT_EMAIL = ''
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

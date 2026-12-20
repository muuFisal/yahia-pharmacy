import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import i18n from '../../lib/i18n'
import { renderWithProviders } from '../../test/renderWithProviders'
import NotFoundPage from './NotFoundPage'
import ServerErrorPage from './ServerErrorPage'

describe.each(['ar', 'en'] as const)('error pages (%s)', (language) => {
  const tr = (key: string) => i18n.getFixedT(language, 'common')(key)

  it('NotFoundPage renders its copy and a back button named by text, with a mirrored arrow', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/" element={<div>HOME</div>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>,
      { route: '/missing', language },
    )

    expect(screen.getByRole('heading', { name: tr('errors.notFound.title') })).toBeInTheDocument()
    expect(screen.getByText(tr('errors.notFound.subtitle'))).toBeInTheDocument()
    const back = screen.getByRole('button', { name: tr('errors.notFound.backButton') })
    const arrow = back.querySelector('.material-symbols-outlined')
    expect(arrow).toHaveTextContent('arrow_back')
    expect(arrow).toHaveClass('rtl:-scale-x-100')
    expect(arrow).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByText('Test Pharmacy')).toBeInTheDocument()

    await user.click(back)
    expect(screen.getByText('HOME')).toBeInTheDocument()
  })

  it('NotFoundPage titles the tab "page not found" with the site name and marks it noindex', () => {
    renderWithProviders(<NotFoundPage />, { route: '/missing', language })
    const expected = i18n.getFixedT(language, 'common')('errors.notFound.documentTitle', { site: 'Test Pharmacy' })
    expect(expected).toContain('Test Pharmacy')
    expect(expected.toLowerCase()).toContain(tr('errors.notFound.title').toLowerCase())
    expect(document.title).toBe(expected)
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })

  it('NotFoundPage for an unknown content page keeps the same tab title, its own path and noindex', () => {
    renderWithProviders(<NotFoundPage requestedPath="/pages/nope" />, { route: '/pages/nope', language })
    expect(document.title).toBe(
      i18n.getFixedT(language, 'common')('errors.notFound.documentTitle', { site: 'Test Pharmacy' }),
    )
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute('href', `${window.location.origin}/pages/nope`)
  })

  it('NotFoundPage keeps the decorative icon out of the "404" digits (in flow, no physical corner offset)', () => {
    renderWithProviders(<NotFoundPage />, { route: '/missing', language })
    const icon = screen.getByText('explore_off')
    const badge = icon.parentElement as HTMLElement
    const digits = screen.getByText(tr('errors.notFound.code'))
    expect(badge).not.toHaveClass('absolute')
    expect(badge.className).not.toMatch(/(^|\s)-?(top|right|left|start|end)-/)
    expect(digits.contains(badge)).toBe(false)
    expect(badge.contains(digits)).toBe(false)
    // The badge comes first (above the digits) in both directions.
    expect(badge.compareDocumentPosition(digits) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('ServerErrorPage renders outside every provider and router, with the neutral name and working actions', async () => {
    await i18n.changeLanguage(language)
    const user = userEvent.setup()
    const onRetry = vi.fn()
    render(<ServerErrorPage onRetry={onRetry} />)

    expect(screen.getByRole('heading', { name: tr('errors.serverError.title') })).toBeInTheDocument()
    expect(screen.getByText(tr('appName'))).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: tr('errors.serverError.retryButton') }))
    expect(onRetry).toHaveBeenCalledTimes(1)
    const home = screen.getByRole('link', { name: tr('errors.notFound.backButton') })
    expect(home).toHaveAttribute('href', '/')
    expect(home.querySelector('.material-symbols-outlined')).toHaveClass('rtl:-scale-x-100')
  })
})

import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import i18n from '@/lib/i18n'
import { renderWithProviders } from '@/test/renderWithProviders'
import AppErrorBoundary from './AppErrorBoundary'
import RouteErrorFallback from './RouteErrorFallback'

const Boom = (): never => {
  throw new Error('boom')
}

describe('AppErrorBoundary', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each(['ar', 'en'] as const)('shows the 500 page when a child throws (%s)', (language) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    renderWithProviders(
      <AppErrorBoundary>
        <Boom />
      </AppErrorBoundary>,
      { language },
    )
    expect(screen.getByRole('heading', { name: i18n.getFixedT(language, 'common')('errors.serverError.title') })).toBeInTheDocument()
  })

  it('restores console.error after the test (no leaked mock)', () => {
    expect(vi.isMockFunction(console.error)).toBe(false)
  })

  it('the data router error element shows the same branded 500 page instead of the router dev screen', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await i18n.changeLanguage('en')
    const router = createMemoryRouter([{ path: '/', element: <Boom />, errorElement: <RouteErrorFallback /> }])
    render(<RouterProvider router={router} />)
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.queryByText(/Unexpected Application Error/)).toBeNull()
  })
})

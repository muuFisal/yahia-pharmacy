import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/renderWithProviders'
import AppErrorBoundary from './AppErrorBoundary'

const Boom = (): never => {
  throw new Error('boom')
}

describe('AppErrorBoundary', () => {
  it('shows the 500 page when a child throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    renderWithProviders(
      <AppErrorBoundary>
        <Boom />
      </AppErrorBoundary>,
      { language: 'en' },
    )
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
  })
})

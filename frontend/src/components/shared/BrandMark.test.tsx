import { describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../test/renderWithProviders'
import { BrandMark } from './BrandMark'

describe('BrandMark', () => {
  it('falls back from a broken dark logo to the light logo, then to the neutral icon', () => {
    renderWithProviders(<BrandMark variant="logo" />, {
      theme: 'dark',
      settings: { logo: 'https://cdn.test/l.png', logoDark: 'https://cdn.test/d.png' },
    })
    const first = screen.getByRole('img', { name: 'Test Pharmacy' })
    expect(first).toHaveAttribute('src', 'https://cdn.test/d.png')
    fireEvent.error(first)
    const second = screen.getByRole('img', { name: 'Test Pharmacy' })
    expect(second).toHaveAttribute('src', 'https://cdn.test/l.png')
    fireEvent.error(second)
    expect(screen.getByTestId('brand-mark-fallback')).toBeInTheDocument()
  })

  it('shows the neutral icon when no image is configured', () => {
    renderWithProviders(<BrandMark />, { settings: null })
    expect(screen.getByTestId('brand-mark-fallback')).toBeInTheDocument()
    expect(document.querySelector('img')).toBeNull()
  })
})

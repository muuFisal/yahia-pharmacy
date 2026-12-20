import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import { mapStorefrontSettings } from '../../settings/storefrontSettings.mapper'
import { card } from '../../catalog/test/fixtures'
import { CART_STORAGE_KEY } from '../state/cartStorage'
import { useCart } from '../state/useCart'
import { AddToCartButton } from './AddToCartButton'

const settings = (platform: Record<string, unknown> = {}) =>
  mapStorefrontSettings({ platform: { currency_label_display: 'EGP', orders_enabled: true, ...platform } })

const Count: React.FC = () => <output data-testid="count">{useCart().count}</output>

describe('AddToCartButton', () => {
  it('adds the product, persists it and shows a short "Added" confirmation', () => {
    renderWithProviders(<><AddToCartButton product={card(1, 'Panadol')} /><Count /></>, { language: 'en', settings: settings() })
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
    expect(screen.getByTestId('count')).toHaveTextContent('1')
    expect(screen.getByRole('button', { name: 'Added' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '{}').lines).toHaveLength(1)
  })

  it('goes back to the idle label after the confirmation', () => {
    vi.useFakeTimers()
    try {
      renderWithProviders(<AddToCartButton product={card(1, 'Panadol')} />, { language: 'en', settings: settings() })
      fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
      act(() => { vi.advanceTimersByTime(2500) })
      expect(screen.getByRole('button', { name: 'Add to cart' })).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('is disabled and adds nothing when out of stock', () => {
    renderWithProviders(<><AddToCartButton product={card(1, 'A', { in_stock: false })} /><Count /></>, { language: 'en', settings: settings() })
    const button = screen.getByRole('button', { name: 'Unavailable' })
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(screen.getByTestId('count')).toHaveTextContent('0')
  })

  it('is disabled when orders are turned off', () => {
    renderWithProviders(<AddToCartButton product={card(1, 'A')} />, { language: 'en', settings: settings({ orders_enabled: false }) })
    // Not the out-of-stock wording: the product is fine, the shop has ordering switched off.
    expect(screen.getByRole('button', { name: 'Ordering paused' })).toBeDisabled()
  })

  it('says ordering is unavailable (not paused) and stays disabled when the settings never loaded', () => {
    renderWithProviders(<><AddToCartButton product={card(1, 'A')} /><Count /></>, { language: 'en', settings: null })
    // No shop decision is known: neutral wording, and ordering still fails closed.
    const button = screen.getByRole('button', { name: 'Ordering unavailable right now' })
    expect(button).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Ordering paused' })).toBeNull()
    fireEvent.click(button)
    expect(screen.getByTestId('count')).toHaveTextContent('0')
  })

  it('shows the prescription notice toast for a prescription product only', () => {
    renderWithProviders(<AddToCartButton product={card(1, 'A', { requires_prescription: true })} />, { language: 'en', settings: settings() })
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
    expect(screen.getByText(/need a prescription/i)).toBeInTheDocument()
  })

  it('shows no prescription toast for an over-the-counter product', () => {
    renderWithProviders(<AddToCartButton product={card(1, 'A')} />, { language: 'en', settings: settings() })
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
    expect(screen.queryByText(/need a prescription/i)).toBeNull()
  })

  it('shows neither "Added" nor the prescription toast when the cart is full', () => {
    const lines = Array.from({ length: 50 }, (_, i) => ({
      productId: i + 100, slug: `s-${i}`, name: `N${i}`, imageUrl: null, requiresPrescription: false, quantity: 1, expectedUnitPrice: '1.00',
    }))
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, lines }))
    renderWithProviders(<><AddToCartButton product={card(1, 'A', { requires_prescription: true })} /><Count /></>, { language: 'en', settings: settings() })
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
    expect(screen.queryByRole('button', { name: 'Added' })).toBeNull()
    expect(screen.queryByText(/need a prescription/i)).toBeNull()
    expect(screen.getByTestId('count')).toHaveTextContent('50')
  })
})

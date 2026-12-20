import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import { CART_STORAGE_KEY } from '../state/cartStorage'
import { mapStorefrontSettings } from '../../settings/storefrontSettings.mapper'
import { CartIcon } from './CartIcon'

vi.mock('../../catalog/api/catalog.api', () => ({ catalogApi: { getProduct: vi.fn().mockRejectedValue(new Error('offline')) } }))

const seed = (quantity: number): void => {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({
    version: 1,
    lines: [{ productId: 1, slug: 'p-1', name: 'Panadol', imageUrl: null, requiresPrescription: false, quantity, expectedUnitPrice: '80.00' }],
  }))
}

describe('CartIcon', () => {
  it('shows no badge for an empty cart and has an accessible label', () => {
    renderWithProviders(<CartIcon />, { language: 'en', settings: mapStorefrontSettings({ platform: { orders_enabled: true } }) })
    expect(screen.getByRole('button', { name: 'Open cart' })).toBeInTheDocument()
    expect(screen.queryByTestId('cart-badge')).toBeNull()
  })

  it('fails closed: with no orders_enabled flag (or no settings at all) an empty cart shows no cart icon', () => {
    const { unmount } = renderWithProviders(<CartIcon />, { language: 'en', settings: mapStorefrontSettings({ platform: {} }) })
    expect(screen.queryByRole('button', { name: 'Open cart' })).toBeNull()
    unmount()
    renderWithProviders(<CartIcon />, { language: 'en', settings: null })
    expect(screen.queryByRole('button', { name: 'Open cart' })).toBeNull()
  })

  it('shows the unit count in the label and caps the badge at 99+', () => {
    seed(99)
    renderWithProviders(<CartIcon />, { language: 'en' })
    expect(screen.getByRole('button', { name: 'Open cart, 99 items' })).toBeInTheDocument()
    expect(screen.getByTestId('cart-badge')).toHaveTextContent('99')
  })

  it('shows 99+ above 99 units', async () => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({
      version: 1,
      lines: [
        { productId: 1, slug: 'p-1', name: 'A', imageUrl: null, requiresPrescription: false, quantity: 99, expectedUnitPrice: '1.00' },
        { productId: 2, slug: 'p-2', name: 'B', imageUrl: null, requiresPrescription: false, quantity: 5, expectedUnitPrice: '1.00' },
      ],
    }))
    renderWithProviders(<CartIcon />, { language: 'en' })
    expect(screen.getByTestId('cart-badge')).toHaveTextContent('99+')
  })

  it('opens the drawer on click', async () => {
    const user = userEvent.setup()
    seed(2)
    renderWithProviders(<CartIcon />, { language: 'en' })
    await user.click(screen.getByRole('button', { name: 'Open cart, 2 items' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})

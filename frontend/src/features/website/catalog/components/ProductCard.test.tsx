import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import { mapStorefrontSettings } from '../../settings/storefrontSettings.mapper'
import type { StorefrontProductCard } from '../api/catalog.types'
import { ProductCard } from './ProductCard'

const product = (over: Partial<StorefrontProductCard> = {}): StorefrontProductCard => ({
  id: 7, slug: 'panadol-extra', sku: 'P-000007', name_display: 'Panadol Extra', brand_display: 'GSK',
  image_url: 'https://cdn.test/p.png', price: '80.00', compare_at_price: '100.00', discount_percent: 20,
  is_offer: true, badge: 'discount', in_stock: true, requires_prescription: false,
  category: { slug: 'pain', name_display: 'Pain relief' }, path: '/products/panadol-extra', ...over,
})

const settings = (platform: Record<string, unknown> = {}) =>
  mapStorefrontSettings({ platform: { orders_enabled: true, orders_whatsapp_phone: '201001112223', currency_label_display: 'EGP', ...platform } })

afterEach(() => vi.restoreAllMocks())

describe('ProductCard', () => {
  it('shows the discount badge, the price and the struck compare-at price', () => {
    const { container } = renderWithProviders(<ProductCard product={product()} />, { language: 'en', settings: settings() })
    expect(screen.getByText('20% OFF')).toBeInTheDocument()
    expect(screen.getByText('80 EGP')).toBeInTheDocument()
    const struck = screen.getByText('100 EGP')
    expect(struck.className).toContain('line-through')
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://cdn.test/p.png')
  })

  it('falls back to the placeholder when the image fails to load', () => {
    const { container } = renderWithProviders(<ProductCard product={product()} />, { language: 'en', settings: settings() })
    fireEvent.error(container.querySelector('img') as HTMLImageElement)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByTestId('catalog-image-placeholder')).toBeInTheDocument()
  })

  it('keeps one tab stop for the product link', () => {
    const { container } = renderWithProviders(<ProductCard product={product()} />, { language: 'en', settings: settings() })
    const imageLink = container.querySelector('a[aria-hidden="true"]')
    expect(imageLink).toHaveAttribute('tabindex', '-1')
  })

  it('shows the Rx chip and no rating UI', () => {
    const { container } = renderWithProviders(
      <ProductCard product={product({ requires_prescription: true })} />,
      { language: 'en', settings: settings() },
    )
    expect(screen.getByText('Rx')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/star|rating|reviews/i)
  })

  it('links to the product path', () => {
    renderWithProviders(<ProductCard product={product()} />, { language: 'en', settings: settings() })
    expect(screen.getAllByRole('link').some((a) => a.getAttribute('href') === '/products/panadol-extra')).toBe(true)
  })

  it('has an add-to-cart button and no WhatsApp order button', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderWithProviders(<ProductCard product={product()} />, { language: 'en', settings: settings() })
    expect(screen.queryByRole('button', { name: /whatsapp/i })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
    expect(open).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Added' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('cart_v1') ?? '{}').lines[0]).toMatchObject({ productId: 7, quantity: 1, expectedUnitPrice: '80.00' })
  })

  it('disables add-to-cart when out of stock', () => {
    renderWithProviders(<ProductCard product={product({ in_stock: false })} />, { language: 'en', settings: settings() })
    expect(screen.getByText('Out of stock')).toBeInTheDocument()
    const button = screen.getByRole('button', { name: 'Unavailable' })
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(localStorage.getItem('cart_v1')).toBeNull()
  })

  it('disables add-to-cart when orders are turned off', () => {
    renderWithProviders(<ProductCard product={product()} />, {
      language: 'en',
      settings: settings({ orders_enabled: false }),
    })
    expect(screen.getByRole('button', { name: 'Ordering paused' })).toBeDisabled()
  })

  it('hides the struck price when the product is not an offer', () => {
    renderWithProviders(
      <ProductCard product={product({ compare_at_price: null, is_offer: false, discount_percent: null, badge: null })} />,
      { language: 'en', settings: settings() },
    )
    expect(screen.queryByText('100 EGP')).toBeNull()
    expect(screen.queryByText(/% OFF/)).toBeNull()
  })
})

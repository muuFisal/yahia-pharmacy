import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import i18n from '../../../../lib/i18n'
import { ApiError } from '../../../../lib/api/errors'
import { mapStorefrontSettings } from '../../settings/storefrontSettings.mapper'
import { product } from '../test/fixtures'

const api = vi.hoisted(() => ({
  listProducts: vi.fn(),
  getFacets: vi.fn(),
  listCategories: vi.fn(),
  getProduct: vi.fn(),
  getCategory: vi.fn(),
}))
vi.mock('../api/catalog.api', () => ({ catalogApi: api }))

import ProductDetailsPage from './ProductDetailsPage'

const settings = (platform: Record<string, unknown> = {}) =>
  mapStorefrontSettings({ platform: { orders_enabled: true, orders_whatsapp_phone: '201001112223', currency_label_display: 'EGP', ...platform } })

const renderPage = (platform: Record<string, unknown> = {}) =>
  renderWithProviders(
    <Routes>
      <Route path="/products/:slug" element={<ProductDetailsPage />} />
    </Routes>,
    { language: 'en', route: '/products/p-7', settings: settings(platform) },
  )

beforeEach(async () => {
  Object.values(api).forEach((m) => m.mockReset())
  await i18n.changeLanguage('en')
})
afterEach(() => vi.restoreAllMocks())

describe('ProductDetailsPage', () => {
  it('renders the product details', async () => {
    api.getProduct.mockResolvedValue(product({ requires_prescription: true, compare_at_price: '100.00', is_offer: true, discount_percent: 20 }))
    renderPage()
    expect(await screen.findByRole('heading', { level: 1, name: 'Panadol Extra' })).toBeInTheDocument()
    expect(api.getProduct).toHaveBeenCalledWith('p-7', expect.anything(), 'en')
    expect(screen.getByText('GSK')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Pain relief' }).every((a) => a.getAttribute('href') === '/categories/pain')).toBe(true)
    expect(screen.getByText('80 EGP')).toBeInTheDocument()
    expect(screen.getByText('100 EGP').className).toContain('line-through')
    expect(screen.getByTestId('rx-notice')).toBeInTheDocument()
    expect(screen.getByText('Paracetamol')).toBeInTheDocument()
    expect(screen.getByText('Tablets and capsules')).toBeInTheDocument()
    expect(screen.getByText('Adults')).toBeInTheDocument()
    expect(screen.getByTestId('product-description').className).toContain('whitespace-pre-line')
    expect(screen.getByTestId('product-description')).toHaveTextContent('Take with water.')
  })

  it('switches the main image from the thumbnails and by keyboard', async () => {
    api.getProduct.mockResolvedValue(product())
    renderPage()
    await screen.findByRole('heading', { level: 1 })
    const main = screen.getByTestId('gallery-main')
    expect(main).toHaveAttribute('src', 'https://cdn.test/main.png')
    const thumbs = screen.getAllByRole('button', { name: /^Show image/ })
    expect(thumbs).toHaveLength(2)
    fireEvent.click(thumbs[1])
    expect(screen.getByTestId('gallery-main')).toHaveAttribute('src', 'https://cdn.test/second.png')
    expect(thumbs[1]).toHaveAttribute('aria-pressed', 'true')
    fireEvent.keyDown(thumbs[1], { key: 'ArrowLeft' })
    expect(screen.getByTestId('gallery-main')).toHaveAttribute('src', 'https://cdn.test/main.png')
  })

  it('lists related products', async () => {
    api.getProduct.mockResolvedValue(product())
    renderPage()
    expect(await screen.findByText('Related item')).toBeInTheDocument()
  })

  it('adds the product to the cart', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    api.getProduct.mockResolvedValue(product())
    renderPage()
    const button = await screen.findByTestId('order-button')
    fireEvent.click(button)
    expect(open).not.toHaveBeenCalled()
    expect(JSON.parse(localStorage.getItem('cart_v1') ?? '{}').lines[0]).toMatchObject({ productId: 7, slug: 'p-7' })
  })

  it('disables the order button when the product is out of stock', async () => {
    api.getProduct.mockResolvedValue(product({ in_stock: false }))
    renderPage()
    const button = await screen.findByTestId('order-button')
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(localStorage.getItem('cart_v1')).toBeNull()
    expect(screen.getAllByText('Out of stock').length).toBeGreaterThan(0)
  })

  it('writes the same head values as the server', async () => {
    api.getProduct.mockResolvedValue(product())
    renderPage({ currency_code: 'EGP' })
    await screen.findByRole('heading', { level: 1 })
    await waitFor(() => expect(document.title).toContain('Panadol Extra'))
    expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute('content', 'Fast relief. Take with water.')
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute('href', `${window.location.origin}/products/p-7`)
    expect(document.head.querySelector('meta[property="og:image"]')).toHaveAttribute('content', 'https://cdn.test/main.png')
    const ld = JSON.parse(document.head.querySelector('script[type="application/ld+json"]')?.textContent ?? '{}')
    expect(ld['@type']).toBe('Product')
    expect(ld.sku).toBe('P-000007')
    expect(ld.offers.price).toBe('80.00')
    expect(ld.offers.availability).toBe('https://schema.org/InStock')
    expect(ld.offers.priceCurrency).toBe('EGP')
  })

  it('leaves the JSON-LD offer out when no currency code is set (no invented currency)', async () => {
    api.getProduct.mockResolvedValue(product())
    renderPage()
    await waitFor(() => expect(document.head.querySelector('script[type="application/ld+json"]')).not.toBeNull())
    const ld = JSON.parse(document.head.querySelector('script[type="application/ld+json"]')?.textContent ?? '{}')
    expect(ld['@type']).toBe('Product')
    expect(ld.offers).toBeUndefined()
  })

  it('shows the stock wording from the settings', async () => {
    api.getProduct.mockResolvedValue(product())
    renderPage({ stock_label_display: 'Ready to ship' })
    expect((await screen.findAllByText('Ready to ship')).length).toBeGreaterThan(0)
    expect(screen.queryByText(i18n.t('products:inStock'))).toBeNull()
  })

  it('renders the themed not-found page for an API 404', async () => {
    api.getProduct.mockImplementation(() => Promise.reject(new ApiError('nope', 404, 'RESOURCE_NOT_FOUND')))
    renderPage()
    expect(await screen.findByText(i18n.t('common:errors.notFound.title'))).toBeInTheDocument()
    await waitFor(() => expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex'))
  })

  it('shows an error with a retry for other failures', async () => {
    let calls = 0
    api.getProduct.mockImplementation(() => {
      calls += 1
      return calls === 1 ? Promise.reject(new ApiError('boom', 500, 'HTTP_500')) : Promise.resolve(product())
    })
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('products:error.retry') }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Panadol Extra' })).toBeInTheDocument()
  })
})

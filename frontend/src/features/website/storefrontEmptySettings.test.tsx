import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders } from '../../test/renderWithProviders'
import type { StorefrontSettings } from '../../app/context'
import { mapStorefrontSettings } from './settings/storefrontSettings.mapper'
import { card, category, paged, product } from './catalog/test/fixtures'
import { placedOrder } from './cart/test/orderFixtures'
import { saveLastOrder } from './cart/lib/lastOrder'
import { saveCart } from './cart/state/cartStorage'

const catalog = vi.hoisted(() => ({
  listProducts: vi.fn(),
  getFacets: vi.fn(),
  listCategories: vi.fn(),
  getProduct: vi.fn(),
  getCategory: vi.fn(),
}))
vi.mock('./catalog/api/catalog.api', () => ({ catalogApi: catalog, toListParams: vi.fn(() => ({})) }))

const content = vi.hoisted(() => ({ page: vi.fn(), faqs: vi.fn() }))
vi.mock('./content/api/content.api', () => ({ contentApi: content }))

const system = vi.hoisted(() => ({ languages: vi.fn(), enumOptions: vi.fn() }))
vi.mock('../dashboard/api/system.api', () => ({ systemApi: system }))

import HomePage from './home/pages/HomePage'
import ProductsPage from './catalog/pages/ProductsPage'
import ProductDetailsPage from './catalog/pages/ProductDetailsPage'
import CategoryPage from './catalog/pages/CategoryPage'
import CartPage from './cart/pages/CartPage'
import { OrderSuccessPage } from './cart/pages/OrderSuccessPage'
import ContactPage from './static/pages/ContactPage'
import AboutPage from './static/pages/AboutPage'
import FaqPage from './content/pages/FaqPage'
import ContentPage from './content/pages/ContentPage'
import Navbar from '../../components/layout/Navbar/Navbar'
import Footer from '../../components/layout/Footer/Footer'
import AnnouncementBar from '../../components/layout/AnnouncementBar'
import FloatingWhatsAppButton from '../../components/shared/FloatingWhatsAppButton'
import LoadingScreen from '../../components/shared/LoadingScreen'

/**
 * Words that only the old bundled business copy carried (brand, marketing claims, currency, credit line).
 * With empty settings none of them may appear: every page shows neutral structure only.
 */
const BUSINESS_COPY = /yahia|يحي[ىي]|24\/7|EGP|ج\.م|Developed by|تم التطوير|💊|🚚|authentic|أصلية/i

const PAGES: Array<[string, string, string, ReactElement]> = [
  ['home', '/', '/', <HomePage />],
  ['products', '/products', '/products', <ProductsPage />],
  ['product', '/products/:slug', '/products/p-7', <ProductDetailsPage />],
  ['category', '/categories/:slug', '/categories/vitamins', <CategoryPage />],
  ['cart', '/cart', '/cart', <CartPage />],
  ['order success', '/cart/success', '/cart/success', <OrderSuccessPage />],
  ['contact', '/contact', '/contact', <ContactPage />],
  ['about', '/about', '/about', <AboutPage />],
  ['faq', '/faq', '/faq', <FaqPage />],
  ['content page', '/pages/:slug', '/pages/delivery', <ContentPage />],
  ['layout', '*', '/', <>
    <AnnouncementBar />
    <Navbar />
    <Footer />
    <FloatingWhatsAppButton />
    <LoadingScreen />
  </>],
]

const EMPTY_SETTINGS: Array<[string, StorefrontSettings | null]> = [
  ['settings failed to load (null)', null],
  ['settings payload empty', mapStorefrontSettings({})],
]

beforeEach(() => {
  Object.values(catalog).forEach((fn) => fn.mockReset())
  catalog.listProducts.mockResolvedValue(paged([card(1, 'Panadol', { requires_prescription: true })]))
  catalog.listCategories.mockResolvedValue([category({ name_display: 'Vitamins' })])
  catalog.getProduct.mockResolvedValue(product({ requires_prescription: true }))
  catalog.getCategory.mockResolvedValue(category({ name_display: 'Vitamins' }))
  catalog.getFacets.mockResolvedValue({ price: { min: null, max: null } })
  content.page.mockResolvedValue({
    slug: 'about', title_display: 'Page', content_display: '<p>Body</p>', meta_title_display: null,
    meta_description_display: null, og_image_url: null, path: '/about', updated_at: null,
  })
  content.faqs.mockResolvedValue([{ id: 1, name_display: 'General', faqs: [{ id: 1, question_display: 'Q?', answer_display: '<p>A</p>' }] }])
  system.languages.mockRejectedValue(new Error('offline'))
  saveCart([
    { productId: 1, slug: 'p-1', name: 'Panadol', imageUrl: null, requiresPrescription: true, quantity: 1, expectedUnitPrice: '19.99' },
  ])
  // The order's own currency label is server order data, not settings copy.
  saveLastOrder({ order: placedOrder({ currency_label_display: 'CUR' }), waUrl: null })
})

afterEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.restoreAllMocks()
})

describe('test_storefront_renders_with_empty_settings', () => {
  describe.each(EMPTY_SETTINGS)('%s', (_label, settings) => {
    it.each(PAGES)('%s renders neutral structure only', async (_name, path, route, element) => {
      for (const language of ['ar', 'en'] as const) {
        const view = renderWithProviders(
          <Routes>
            <Route path={path} element={element} />
          </Routes>,
          { route, language, settings },
        )
        // Let every mocked request settle so loaded content is part of the check.
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 0))
        })
        await waitFor(() => expect(view.container.querySelector('[data-testid="catalog-section-skeleton"]')).toBeNull())
        expect(view.container.textContent).not.toMatch(BUSINESS_COPY)
        // No client image, no menu, no admin link, no WhatsApp template action.
        expect(document.querySelectorAll('img[src*="logo"]')).toHaveLength(0)
        expect(document.querySelector('a[href*="/admin"]')).toBeNull()
        expect(screen.queryByTestId('mobile-menu')?.querySelectorAll('a[href]:not([href="/"])') ?? []).toHaveLength(0)
        view.unmount()
      }
    })
  })

  it('home page without settings hides the copy sections and keeps the catalog sections with neutral headings', async () => {
    const view = renderWithProviders(<HomePage />, { route: '/', language: 'en', settings: null })
    expect(await screen.findByText('Vitamins')).toBeInTheDocument()
    expect(await screen.findAllByText('Panadol')).not.toHaveLength(0)
    expect(view.container.querySelector('h1')).toBeNull()
  })
})

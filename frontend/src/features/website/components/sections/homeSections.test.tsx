import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import type { StorefrontSettings } from '../../../../app/context'
import i18n from '../../../../lib/i18n'
import { mapStorefrontSettings } from '../../settings/storefrontSettings.mapper'
import { HeroSection } from './HeroSection'
import { PrescriptionBanner } from './PrescriptionBanner'
import { TrustFeatures } from './TrustFeatures'
import { AboutUsSection } from './AboutUsSection'
import { CategoriesSection } from './CategoriesSection'
import { OffersSection } from './OffersSection'
import { ProductsSection } from './ProductsSection'
import { catalogApi } from '../../catalog/api/catalog.api'
import type { ProductListQuery, StorefrontCategory, StorefrontProductCard } from '../../catalog/api/catalog.types'

vi.mock('../../catalog/api/catalog.api', () => ({
  catalogApi: { listProducts: vi.fn(), listCategories: vi.fn() },
}))

const seeded = (over: Record<string, unknown> = {}): StorefrontSettings =>
  mapStorefrontSettings({
    home: {
      hero: {
        visible: true,
        badge: 'Badge X',
        title_line1: 'Line One',
        title_line2: 'Line Two',
        subtitle: 'Sub X',
        cta_primary_label: 'Primary X',
        cta_secondary_label: 'Secondary X',
        highlights: [{ icon: 'verified', title: 'HL Title', subtitle: 'HL Sub' }],
        card_title: 'Card X',
        card_description: 'Card Desc',
        trusted_value: '+99',
        trusted_label: 'Happy',
      },
      hero_image_url: null,
      prescription_banner: {
        visible: true, pill: 'Pill X', title: 'Banner X', subtitle: 'BSub', checks: [{ text: 'Check 1' }, { text: 'Check 2' }], cta_label: 'Banner CTA',
      },
      trust_features: { visible: true, items: [{ icon: 'chat', title: 'Trust 1', description: 'TD 1' }, { icon: 'verified_user', title: 'Trust 2', description: 'TD 2' }] },
      about: {
        visible: true, pill: 'About Pill', title: 'About Title', subtitle: 'About Sub', description: 'About Desc',
        years_value: '12+', years_title: 'Years', years_subtitle: 'Certified', badge: 'Auth Badge', cta_label: 'About CTA',
        stats: [], features: [{ icon: 'verified', title: 'Feat 1', description: 'FD 1' }],
      },
      about_image_url: null,
      ...over,
    },
    messaging: { prescription_message_display: 'Rx for {brand}', consultation_message_display: 'Ask {brand}' },
  })

describe('home sections read from settings', () => {
  it('Hero renders settings copy, highlights and the placeholder when no image', () => {
    renderWithProviders(<HeroSection />, { settings: seeded() })
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Line One')
    expect(screen.getByText('Line Two')).toBeInTheDocument()
    expect(screen.getByText('HL Title')).toBeInTheDocument()
    expect(screen.getByText('Primary X')).toBeInTheDocument()
    expect(screen.getByText('+99')).toBeInTheDocument()
    expect(screen.getByTestId('section-image-placeholder')).toBeInTheDocument()
    expect(document.querySelector('img')).toBeNull()
  })

  it('Hero uses hero_image_url when present', () => {
    renderWithProviders(<HeroSection />, { settings: seeded({ hero_image_url: 'https://cdn.test/h.png' }) })
    expect(document.querySelector('img')).toHaveAttribute('src', 'https://cdn.test/h.png')
    expect(screen.queryByTestId('section-image-placeholder')).toBeNull()
  })

  it('Hero, banner, trust and about render nothing when visible=false', () => {
    const hidden = seeded({
      hero: { visible: false, badge: 'Hidden Badge' },
      prescription_banner: { visible: false, title: 'Hidden Banner' },
      trust_features: { visible: false, items: [{ icon: 'chat', title: 'Hidden Trust' }] },
      about: { visible: false, title: 'Hidden About' },
    })
    const { container } = renderWithProviders(
      <>
        <HeroSection />
        <PrescriptionBanner />
        <TrustFeatures />
        <AboutUsSection />
      </>,
      { settings: hidden },
    )
    expect(container.querySelector('section')).toBeNull()
  })

  it('Banner renders every check', () => {
    renderWithProviders(<PrescriptionBanner />, { settings: seeded() })
    expect(screen.getByText('Banner X')).toBeInTheDocument()
    expect(screen.getByText('Check 1')).toBeInTheDocument()
    expect(screen.getByText('Check 2')).toBeInTheDocument()
    expect(screen.getByText('Banner CTA')).toBeInTheDocument()
  })

  it('Trust renders the list and nothing without items or settings', () => {
    renderWithProviders(<TrustFeatures />, { settings: seeded() })
    expect(screen.getByText('Trust 1')).toBeInTheDocument()
    expect(screen.getByText('TD 2')).toBeInTheDocument()
  })

  it('Trust renders nothing when the home group is missing', () => {
    const { container } = renderWithProviders(<TrustFeatures />, { settings: null })
    expect(container.querySelector('section')).toBeNull()
  })

  it('About renders settings copy, features and the placeholder image', () => {
    renderWithProviders(<AboutUsSection />, { settings: seeded() })
    expect(screen.getByText('About Title')).toBeInTheDocument()
    expect(screen.getByText('Feat 1')).toBeInTheDocument()
    expect(screen.getByText('12+')).toBeInTheDocument()
    expect(screen.getByText('Auth Badge')).toBeInTheDocument()
    expect(screen.getByTestId('section-image-placeholder')).toBeInTheDocument()
  })

  it.each(['ar', 'en'] as const)('API down (%s): hero, banner, about and trust render nothing (no invented copy)', async (language) => {
    await i18n.changeLanguage(language)
    const { container } = renderWithProviders(
      <>
        <HeroSection />
        <PrescriptionBanner />
        <AboutUsSection />
        <TrustFeatures />
      </>,
      { settings: null, language },
    )
    expect(container.querySelector('section')).toBeNull()
    expect(container.querySelector('h1, h2, h3, button, img')).toBeNull()
  })

  it('WhatsApp buttons are hidden when their message template is missing', () => {
    const noTemplates: StorefrontSettings = { ...seeded(), messaging: {} }
    renderWithProviders(
      <>
        <HeroSection />
        <PrescriptionBanner />
        <AboutUsSection />
      </>,
      { settings: noTemplates },
    )
    expect(screen.getByText('Line Two')).toBeInTheDocument()
    for (const label of ['Primary X', 'Secondary X', 'Banner CTA', 'About CTA']) expect(screen.queryByText(label)).toBeNull()
  })

  it('WhatsApp buttons send the settings template with the brand filled in', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderWithProviders(<PrescriptionBanner />, {
      settings: { ...seeded(), ordersWhatsappPhone: '01011111111' },
    })
    screen.getByText('Banner CTA').click()
    expect(openSpy).toHaveBeenCalledWith(
      'https://wa.me/201011111111?text=' + encodeURIComponent('Rx for Test Pharmacy'),
      '_blank',
      'noopener,noreferrer',
    )
    openSpy.mockRestore()
  })
})

const card = (id: number, name: string, over: Partial<StorefrontProductCard> = {}): StorefrontProductCard => ({
  id, slug: `p-${id}`, sku: `P-${id}`, name_display: name, brand_display: null, image_url: null,
  price: '10.00', compare_at_price: null, discount_percent: null, is_offer: false, badge: null,
  in_stock: true, requires_prescription: false, category: { slug: 'c', name_display: 'Cat' }, path: `/products/p-${id}`,
  ...over,
})
const page = (items: StorefrontProductCard[]) => ({
  items,
  pagination: { total: items.length, per_page: 8, current_page: 1, last_page: 1 },
})
const category = (id: number, name: string): StorefrontCategory => ({
  id, slug: `c-${id}`, name_display: name, description_display: null, image_url: null, products_count: 3, path: `/categories/c-${id}`,
})

const catalogSettings = (over: Record<string, unknown> = {}): StorefrontSettings =>
  mapStorefrontSettings({
    home: {
      categories_section: { visible: true, pill: 'Cat Pill', title: 'Cats From Settings', subtitle: 'Cat Sub' },
      offers_section: { visible: true, title: 'Offers From Settings', subtitle: 'Off Sub', badge: 'Up to 35%', limit: 12 },
      products_section: { visible: true, title: 'Products From Settings', subtitle: 'Prod Sub', cta_label: 'See everything', limit: 4, sort: 'newest' },
      ...over,
    },
  })

describe('catalog home sections', () => {
  beforeEach(() => {
    vi.mocked(catalogApi.listProducts).mockReset()
    vi.mocked(catalogApi.listCategories).mockReset()
  })

  it('categories: copy comes from settings and the data from the API', async () => {
    vi.mocked(catalogApi.listCategories).mockResolvedValue([category(1, 'Vitamins')])
    renderWithProviders(<CategoriesSection />, { settings: catalogSettings(), language: 'en' })
    expect(screen.getByTestId('catalog-section-skeleton')).toBeInTheDocument()
    expect(await screen.findByText('Vitamins')).toBeInTheDocument()
    expect(screen.getByText('Cats From Settings')).toBeInTheDocument()
    expect(screen.getByText('Cat Sub')).toBeInTheDocument()
  })

  it('offers: requests offers sorted by discount, limited by the settings, and uses the settings badge', async () => {
    vi.mocked(catalogApi.listProducts).mockResolvedValue(page([card(1, 'Deal A', { is_offer: true, compare_at_price: '20.00', discount_percent: 50, badge: 'discount' })]))
    renderWithProviders(<OffersSection />, { settings: catalogSettings(), language: 'en' })
    expect(await screen.findByText('Deal A')).toBeInTheDocument()
    expect(screen.getByText('Offers From Settings')).toBeInTheDocument()
    expect(screen.getByText(/Up to 35%/)).toBeInTheDocument()
    const query = vi.mocked(catalogApi.listProducts).mock.calls[0][0] as ProductListQuery
    expect(query).toMatchObject({ offers: true, sort: 'discount', perPage: 12, page: 1 })
  })

  it('products: requests the settings sort and limit and uses the settings CTA', async () => {
    vi.mocked(catalogApi.listProducts).mockResolvedValue(page([card(2, 'Item B')]))
    renderWithProviders(<ProductsSection />, { settings: catalogSettings(), language: 'en' })
    expect(await screen.findByText('Item B')).toBeInTheDocument()
    expect(screen.getByText('Products From Settings')).toBeInTheDocument()
    expect(screen.getByText('See everything')).toBeInTheDocument()
    const query = vi.mocked(catalogApi.listProducts).mock.calls[0][0] as ProductListQuery
    expect(query).toMatchObject({ offers: false, sort: 'newest', perPage: 4 })
  })

  it.each(['ar', 'en'] as const)('the "see all" arrows point forward in the reading direction (%s), and are not read out', async (language) => {
    vi.mocked(catalogApi.listCategories).mockResolvedValue([category(1, 'Vitamins')])
    vi.mocked(catalogApi.listProducts).mockResolvedValue(page([card(2, 'Item B')]))
    renderWithProviders(<><CategoriesSection /><ProductsSection /></>, { settings: catalogSettings(), language })
    await screen.findByText('Item B')
    const arrows = Array.from(document.querySelectorAll('.material-symbols-outlined')).filter((el) => el.textContent === 'arrow_forward')
    expect(arrows).toHaveLength(2)
    for (const arrow of arrows) {
      // One glyph mirrored by the page direction (rtl:rotate-180), never an isRTL-picked glyph.
      expect(arrow).toHaveClass('rtl:rotate-180')
      expect(arrow).toHaveAttribute('aria-hidden', 'true')
    }
    expect(screen.getByRole('link', { name: 'See everything' })).toBeInTheDocument()
  })

  it('a hidden section renders nothing and does not call the API', () => {
    const hidden = catalogSettings({
      categories_section: { visible: false, title: 'No' },
      offers_section: { visible: false, title: 'No' },
      products_section: { visible: false, title: 'No' },
    })
    const { container } = renderWithProviders(
      <>
        <CategoriesSection />
        <OffersSection />
        <ProductsSection />
      </>,
      { settings: hidden },
    )
    expect(container.querySelector('section')).toBeNull()
    expect(catalogApi.listCategories).not.toHaveBeenCalled()
    expect(catalogApi.listProducts).not.toHaveBeenCalled()
  })

  it('an empty API result hides the section', async () => {
    vi.mocked(catalogApi.listCategories).mockResolvedValue([])
    vi.mocked(catalogApi.listProducts).mockResolvedValue(page([]))
    const { container } = renderWithProviders(
      <>
        <CategoriesSection />
        <OffersSection />
        <ProductsSection />
      </>,
      { settings: catalogSettings(), language: 'en' },
    )
    await waitFor(() => expect(container.querySelector('section')).toBeNull())
  })

  it('an API error hides the section silently', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.mocked(catalogApi.listProducts).mockRejectedValue(new Error('boom'))
    const { container } = renderWithProviders(<ProductsSection />, { settings: catalogSettings(), language: 'en' })
    await waitFor(() => expect(container.querySelector('section')).toBeNull())
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })

  it('missing settings: neutral heading, best sellers, 8 items', async () => {
    vi.mocked(catalogApi.listProducts).mockResolvedValue(page([card(3, 'Item C')]))
    const { container } = renderWithProviders(<ProductsSection />, { settings: null, language: 'en' })
    expect(await screen.findByText('Item C')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(i18n.t('home:headings.products', { lng: 'en' }))
    expect(container.textContent).not.toMatch(/yahia/i)
    const query = vi.mocked(catalogApi.listProducts).mock.calls[0][0] as ProductListQuery
    expect(query).toMatchObject({ sort: 'best_sellers', perPage: 8 })
  })

  it('an unknown sort from the settings falls back to best sellers', async () => {
    vi.mocked(catalogApi.listProducts).mockResolvedValue(page([card(4, 'Item D')]))
    renderWithProviders(<ProductsSection />, {
      settings: catalogSettings({ products_section: { visible: true, sort: 'rating' } }),
      language: 'en',
    })
    expect(await screen.findByText('Item D')).toBeInTheDocument()
    const query = vi.mocked(catalogApi.listProducts).mock.calls[0][0] as ProductListQuery
    expect(query.sort).toBe('best_sellers')
  })
})

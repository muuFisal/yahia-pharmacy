import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { Link, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import i18n from '../../../../lib/i18n'
import { ApiError } from '../../../../lib/api/errors'
import type { PagedResult } from '../../../../types/api'
import type { StorefrontProductCard } from '../api/catalog.types'
import { mapStorefrontSettings } from '../../settings/storefrontSettings.mapper'
import { card, category, paged } from '../test/fixtures'

const api = vi.hoisted(() => ({
  listProducts: vi.fn(),
  getFacets: vi.fn(),
  listCategories: vi.fn(),
  getProduct: vi.fn(),
  getCategory: vi.fn(),
}))
vi.mock('../api/catalog.api', () => ({ catalogApi: api }))

import ProductsPage from './ProductsPage'

const Probe = () => (
  <>
    <output data-testid="search">{useLocation().search}</output>
    <output data-testid="nav-type">{useNavigationType()}</output>
  </>
)

const renderPage = (route = '/products') =>
  renderWithProviders(
    <>
      <ProductsPage />
      <Probe />
    </>,
    {
      language: 'en',
      route,
      settings: mapStorefrontSettings({ platform: { orders_whatsapp_phone: '201001112223', currency_label_display: 'EGP' } }),
    },
  )

const lastQuery = () => api.listProducts.mock.calls.at(-1)?.[0]

beforeEach(async () => {
  Object.values(api).forEach((m) => m.mockReset())
  api.getFacets.mockResolvedValue({ price: { min: '10.00', max: '500.00' } })
  api.listCategories.mockResolvedValue([category()])
  await i18n.changeLanguage('en')
})

afterEach(() => vi.restoreAllMocks())

describe('ProductsPage', () => {
  it('shows a skeleton, then the products and the total', async () => {
    api.listProducts.mockResolvedValue(paged([card(1, 'Panadol'), card(2, 'Brufen')], 1, 1, 2))
    renderPage()
    expect(screen.getByTestId('catalog-skeleton')).toBeInTheDocument()
    expect(await screen.findByText('Panadol')).toBeInTheDocument()
    expect(screen.getByText('Brufen')).toBeInTheDocument()
    expect(screen.getByTestId('catalog-count')).toHaveTextContent('2')
    expect(api.listProducts).toHaveBeenCalledWith(expect.objectContaining({ page: 1, perPage: 12, sort: 'best_sellers' }), expect.anything(), 'en')
  })

  it('updates the URL and the request params when filters change', async () => {
    api.listProducts.mockResolvedValue(paged([card(1, 'Panadol')]))
    renderPage()
    await screen.findByText('Panadol')

    fireEvent.click(screen.getByRole('checkbox', { name: 'Special Offers Only' }))
    await waitFor(() => expect(lastQuery().offers).toBe(true))
    expect(screen.getByTestId('search')).toHaveTextContent('offers=1')

    fireEvent.click(screen.getByRole('button', { name: 'Syrup & Liquids' }))
    await waitFor(() => expect(lastQuery().dosageForms).toEqual(['syrup_liquid']))
    expect(screen.getByTestId('search')).toHaveTextContent('dosage=syrup_liquid')

    fireEvent.click(await screen.findByRole('button', { name: 'Pain relief' }))
    await waitFor(() => expect(lastQuery().category).toBe('pain'))

    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'price_asc' } })
    await waitFor(() => expect(lastQuery().sort).toBe('price_asc'))
    expect(screen.getByTestId('search')).toHaveTextContent('sort=price_asc')
  })

  it('debounces the search input', async () => {
    api.listProducts.mockResolvedValue(paged([card(1, 'Panadol')]))
    renderPage()
    await screen.findByText('Panadol')
    const calls = api.listProducts.mock.calls.length
    fireEvent.change(screen.getByLabelText('Search Medicines'), { target: { value: 'pana' } })
    expect(api.listProducts.mock.calls.length).toBe(calls)
    await waitFor(() => expect(lastQuery().search).toBe('pana'), { timeout: 2000 })
    expect(screen.getByTestId('search')).toHaveTextContent('q=pana')
  })

  it('sends the price as a string and clamps it to the facet bounds', async () => {
    api.listProducts.mockResolvedValue(paged([card(1, 'Panadol')]))
    renderPage()
    await screen.findByText('Panadol')
    const max = await screen.findByLabelText('Max Price')
    expect(max).toHaveAttribute('max', '500.00')
    fireEvent.change(max, { target: { value: '9999' } })
    fireEvent.blur(max)
    await waitFor(() => expect(lastQuery().maxPrice).toBe('500.00'))
    expect(typeof lastQuery().maxPrice).toBe('string')
  })

  it('appends on load more and replaces the list when a filter changes', async () => {
    api.listProducts.mockImplementation((q: { page: number; offers: boolean }) => {
      if (q.offers) return Promise.resolve(paged([card(9, 'Offer item')]))
      return Promise.resolve(q.page === 1 ? paged([card(1, 'Panadol')], 1, 2, 2) : paged([card(2, 'Brufen')], 2, 2, 2))
    })
    renderPage()
    await screen.findByText('Panadol')
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }))
    expect(await screen.findByText('Brufen')).toBeInTheDocument()
    expect(screen.getByText('Panadol')).toBeInTheDocument()
    expect(lastQuery().page).toBe(2)
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Special Offers Only' }))
    expect(await screen.findByText('Offer item')).toBeInTheDocument()
    expect(screen.queryByText('Panadol')).toBeNull()
    expect(screen.queryByText('Brufen')).toBeNull()
    expect(lastQuery().page).toBe(1)
  })

  it('shows the empty state and resets the filters from it', async () => {
    api.listProducts.mockImplementation((q: { offers: boolean }) =>
      Promise.resolve(q.offers ? paged([]) : paged([card(1, 'Panadol')])),
    )
    renderPage('/products?offers=1')
    expect(await screen.findByText('No products found')).toBeInTheDocument()
    const empty = screen.getByTestId('catalog-empty')
    fireEvent.click(within(empty).getByRole('button', { name: 'Reset Filters' }))
    expect(await screen.findByText('Panadol')).toBeInTheDocument()
    expect(screen.getByTestId('search')).toHaveTextContent('')
  })

  it('shows an error with a retry', async () => {
    let calls = 0
    api.listProducts.mockImplementation(() => {
      calls += 1
      return calls === 1 ? Promise.reject(new ApiError('boom', 500, 'HTTP_500')) : Promise.resolve(paged([card(1, 'Panadol')]))
    })
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('products:error.retry') }))
    expect(await screen.findByText('Panadol')).toBeInTheDocument()
    expect(calls).toBe(2)
  })

  it('keeps the items and offers a retry when load more fails', async () => {
    let calls = 0
    api.listProducts.mockImplementation((q: { page: number }) => {
      calls += 1
      if (q.page === 1) return Promise.resolve(paged([card(1, 'Panadol')], 1, 2, 2))
      return calls === 2 ? Promise.reject(new ApiError('boom', 500, 'HTTP_500')) : Promise.resolve(paged([card(2, 'Brufen')], 2, 2, 2))
    })
    renderPage()
    await screen.findByText('Panadol')
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }))
    const retry = await screen.findByRole('button', { name: i18n.t('products:error.retry') })
    expect(screen.getByText('Panadol')).toBeInTheDocument()
    fireEvent.click(retry)
    expect(await screen.findByText('Brufen')).toBeInTheDocument()
  })

  it('never lets a stale response overwrite a newer one', async () => {
    let resolveFirst: (v: PagedResult<StorefrontProductCard>) => void = () => {}
    api.listProducts.mockImplementation((q: { offers: boolean }) =>
      q.offers
        ? Promise.resolve(paged([card(2, 'Newer result')]))
        : new Promise((resolve) => {
            resolveFirst = resolve
          }),
    )
    renderPage()
    await waitFor(() => expect(api.listProducts).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Special Offers Only' }))
    expect(await screen.findByText('Newer result')).toBeInTheDocument()
    resolveFirst(paged([card(1, 'Stale result')]))
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByText('Stale result')).toBeNull()
    expect(screen.getByText('Newer result')).toBeInTheDocument()
  })

  it('opens WhatsApp with the prescription message from the header', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    api.listProducts.mockResolvedValue(paged([card(1, 'Panadol')]))
    renderPage()
    await screen.findByText('Panadol')
    fireEvent.click(screen.getByRole('button', { name: i18n.t('products:prescriptionCta') }))
    expect(open).toHaveBeenCalledTimes(1)
    const url = decodeURIComponent(String(open.mock.calls[0][0]))
    expect(url).toContain('201001112223')
    expect(url).toContain(i18n.t('common:whatsapp.prescription'))
  })

  it('replaces the history entry for search but pushes it for discrete filters', async () => {
    api.listProducts.mockResolvedValue(paged([card(1, 'Panadol')]))
    renderPage()
    await screen.findByText('Panadol')
    fireEvent.change(screen.getByLabelText('Search Medicines'), { target: { value: 'pana' } })
    await waitFor(() => expect(lastQuery().search).toBe('pana'), { timeout: 2000 })
    expect(screen.getByTestId('nav-type')).toHaveTextContent('REPLACE')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Special Offers Only' }))
    await waitFor(() => expect(lastQuery().offers).toBe(true))
    expect(screen.getByTestId('nav-type')).toHaveTextContent('PUSH')
  })

  it('does not re-add a search after its chip removed it or after a reset', async () => {
    api.listProducts.mockResolvedValue(paged([card(1, 'Panadol')]))
    renderPage('/products?q=old')
    await screen.findByText('Panadol')
    const field = screen.getByLabelText('Search Medicines')
    fireEvent.change(field, { target: { value: 'newer' } })
    fireEvent.click(screen.getByRole('button', { name: 'Remove filter: "old"' }))
    await new Promise((r) => setTimeout(r, 500))
    expect(screen.getByTestId('search')).toHaveTextContent('')
    expect(field).toHaveValue('')

    fireEvent.click(screen.getByRole('checkbox', { name: 'Special Offers Only' }))
    fireEvent.change(field, { target: { value: 'again' } })
    fireEvent.click(screen.getByRole('button', { name: /Reset Filters/ }))
    await new Promise((r) => setTimeout(r, 500))
    expect(screen.getByTestId('search')).toHaveTextContent('')
    expect(field).toHaveValue('')
  })

  it('does not append a stale load-more page after a filter change', async () => {
    let resolveMore: (v: PagedResult<StorefrontProductCard>) => void = () => {}
    api.listProducts.mockImplementation((q: { page: number; offers: boolean }) => {
      if (q.offers) return Promise.resolve(paged([card(9, 'Offer item')]))
      if (q.page === 1) return Promise.resolve(paged([card(1, 'Panadol')], 1, 2, 2))
      return new Promise((resolve) => {
        resolveMore = resolve
      })
    })
    renderPage()
    await screen.findByText('Panadol')
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }))
    await waitFor(() => expect(lastQuery().page).toBe(2))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Special Offers Only' }))
    expect(await screen.findByText('Offer item')).toBeInTheDocument()
    resolveMore(paged([card(2, 'Stale page two')], 2, 2, 2))
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByText('Stale page two')).toBeNull()
    expect(screen.getByText('Offer item')).toBeInTheDocument()
  })

  it('applies a pending search when the filters sheet closes within the debounce', async () => {
    api.listProducts.mockResolvedValue(paged([card(1, 'Panadol')]))
    renderPage()
    await screen.findByText('Panadol')
    fireEvent.click(screen.getByRole('button', { name: /^Filters/ }))
    const dialogSearch = screen.getAllByLabelText('Search Medicines').at(-1) as HTMLElement
    fireEvent.change(dialogSearch, { target: { value: 'quick' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply Filters' }))
    await waitFor(() => expect(lastQuery().search).toBe('quick'))
  })

  it('commits the search immediately on Enter', async () => {
    api.listProducts.mockResolvedValue(paged([card(1, 'Panadol')]))
    renderPage()
    await screen.findByText('Panadol')
    const field = screen.getByLabelText('Search Medicines')
    fireEvent.change(field, { target: { value: 'enter' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    await waitFor(() => expect(lastQuery().search).toBe('enter'), { timeout: 200 })
  })

  it('never hijacks a navigation made within the search debounce', async () => {
    api.listProducts.mockResolvedValue(paged([card(1, 'Panadol')]))
    renderWithProviders(
      <Routes>
        <Route path="/products" element={<><ProductsPage /><Link to="/products/x">go</Link></>} />
        <Route path="/products/x" element={<Probe />} />
      </Routes>,
      { language: 'en', route: '/products', settings: mapStorefrontSettings({ platform: { orders_whatsapp_phone: '201001112223' } }) },
    )
    await screen.findByText('Panadol')
    fireEvent.change(screen.getByLabelText('Search Medicines'), { target: { value: 'late' } })
    fireEvent.click(screen.getByRole('link', { name: 'go' }))
    await new Promise((r) => setTimeout(r, 500))
    expect(screen.getByTestId('search')).toHaveTextContent('')
    expect(screen.queryByLabelText('Search Medicines')).toBeNull()
    expect(screen.getByTestId('nav-type')).toHaveTextContent('PUSH')
  })

  it('has no rating UI', async () => {
    api.listProducts.mockResolvedValue(paged([card(1, 'Panadol')]))
    const { container } = renderPage()
    await screen.findByText('Panadol')
    expect(container.textContent).not.toMatch(/rating|top rated|reviews/i)
  })
})

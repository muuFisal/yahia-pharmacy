import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import i18n from '../../../../lib/i18n'
import { ApiError } from '../../../../lib/api/errors'
import { card, category, paged } from '../test/fixtures'

const api = vi.hoisted(() => ({
  listProducts: vi.fn(),
  getFacets: vi.fn(),
  listCategories: vi.fn(),
  getProduct: vi.fn(),
  getCategory: vi.fn(),
}))
vi.mock('../api/catalog.api', () => ({ catalogApi: api }))

import CategoryPage from './CategoryPage'

const renderPage = (route = '/categories/pain?category=other') =>
  renderWithProviders(
    <Routes>
      <Route path="/categories/:slug" element={<CategoryPage />} />
    </Routes>,
    { language: 'en', route },
  )

beforeEach(async () => {
  Object.values(api).forEach((m) => m.mockReset())
  api.getFacets.mockResolvedValue({ price: { min: '10.00', max: '500.00' } })
  api.listCategories.mockResolvedValue([category()])
  await i18n.changeLanguage('en')
})

describe('CategoryPage', () => {
  it('renders the header and locks the list to the category', async () => {
    api.getCategory.mockResolvedValue(category({ description_display: 'Everything for pain', image_url: 'https://cdn.test/c.png' }))
    api.listProducts.mockResolvedValue(paged([card(1, 'Panadol')]))
    renderPage()
    expect(await screen.findByRole('heading', { level: 1, name: 'Pain relief' })).toBeInTheDocument()
    expect(screen.getByText('Everything for pain')).toBeInTheDocument()
    expect(await screen.findByText('Panadol')).toBeInTheDocument()
    expect(api.getCategory).toHaveBeenCalledWith('pain', expect.anything(), 'en')
    expect(api.listProducts).toHaveBeenCalledWith(expect.objectContaining({ category: 'pain' }), expect.anything(), 'en')
    // the category filter is not offered on a category page
    expect(screen.queryByText('Medical Category')).toBeNull()
  })

  it('asks for the facets of the locked category, not of the whole catalog (or a ?category= in the URL)', async () => {
    api.getCategory.mockResolvedValue(category())
    api.listProducts.mockResolvedValue(paged([card(1, 'Panadol')]))
    renderPage()
    await screen.findByText('Panadol')
    await waitFor(() => expect(api.getFacets).toHaveBeenCalledWith(expect.anything(), 'en', 'pain'))
    expect(api.getFacets).not.toHaveBeenCalledWith(expect.anything(), 'en', 'other')
  })

  it('writes the category head', async () => {
    api.getCategory.mockResolvedValue(category({ description_display: 'Everything for pain' }))
    api.listProducts.mockResolvedValue(paged([card(1, 'Panadol')]))
    renderPage()
    await screen.findByRole('heading', { level: 1, name: 'Pain relief' })
    await waitFor(() => expect(document.title).toContain('Pain relief'))
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute('href', `${window.location.origin}/categories/pain`)
    expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute('content', 'Everything for pain')
  })

  it('renders the themed not-found page for an unknown category', async () => {
    api.getCategory.mockImplementation(() => Promise.reject(new ApiError('nope', 404, 'RESOURCE_NOT_FOUND')))
    api.listProducts.mockResolvedValue(paged([]))
    renderPage()
    expect(await screen.findByText(i18n.t('common:errors.notFound.title'))).toBeInTheDocument()
    await waitFor(() => expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex'))
  })
})

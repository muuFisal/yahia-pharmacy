import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { fireEvent } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import i18n from '../../../../lib/i18n'
import { ApiError } from '../../../../lib/api/errors'
import type { ContentPageData } from '../api/content.types'

const api = vi.hoisted(() => ({ page: vi.fn() }))
vi.mock('../api/content.api', () => ({ contentApi: { page: api.page, pageLinks: vi.fn(), faqs: vi.fn() } }))

import ContentPage from './ContentPage'

const page = (over: Partial<ContentPageData> = {}): ContentPageData => ({
  slug: 'delivery',
  title_display: 'Delivery',
  content_display: '<h2>Zones</h2><p>Fast <a href="javascript:alert(1)">link</a><img src=x onerror=alert(1)></p>',
  meta_title_display: null,
  meta_description_display: null,
  og_image_url: null,
  path: '/pages/delivery',
  updated_at: null,
  ...over,
})

const renderPage = (route = '/pages/delivery') =>
  renderWithProviders(
    <Routes>
      <Route path="/pages/:slug" element={<ContentPage />} />
      <Route path="/privacy" element={<ContentPage />} />
    </Routes>,
    { language: 'en', route },
  )

beforeEach(async () => {
  api.page.mockReset()
  await i18n.changeLanguage('en')
})

describe('ContentPage', () => {
  it('shows a skeleton, then the title and the sanitized body', async () => {
    api.page.mockResolvedValue(page())
    renderPage()
    expect(screen.getByTestId('content-page-skeleton')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 1, name: 'Delivery' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Zones' })).toBeInTheDocument()
    const article = screen.getByRole('article')
    expect(article.querySelector('img')).toBeNull()
    expect(article.querySelector('a')).toBeNull()
    expect(article).toHaveTextContent('link')
    expect(api.page).toHaveBeenCalledWith('delivery', expect.anything(), 'en')
  })

  it('maps the /privacy alias to the privacy-policy slug', async () => {
    api.page.mockResolvedValue(page({ slug: 'privacy-policy', title_display: 'Privacy', path: '/privacy' }))
    renderPage('/privacy')
    await screen.findByRole('heading', { level: 1, name: 'Privacy' })
    expect(api.page).toHaveBeenCalledWith('privacy-policy', expect.anything(), 'en')
  })

  it('writes the meta title verbatim into the document title', async () => {
    api.page.mockResolvedValue(page({ meta_title_display: 'Delivery | Yahia Pharmacy' }))
    renderPage()
    await screen.findByRole('heading', { level: 1 })
    await waitFor(() => expect(document.title).toBe('Delivery | Yahia Pharmacy'))
  })

  it('renders the themed not-found page for an API 404', async () => {
    api.page.mockImplementation(() => Promise.reject(new ApiError('nope', 404, 'RESOURCE_NOT_FOUND')))
    renderPage()
    expect(await screen.findByText(i18n.t('common:errors.notFound.title'))).toBeInTheDocument()
    await waitFor(() => expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex'))
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute('href', `${window.location.origin}/pages/delivery`)
    await waitFor(() => expect(document.title).toBe('Test Pharmacy'))
  })

  it('offers a retry after a server error', async () => {
    let calls = 0
    api.page.mockImplementation(() => {
      calls += 1
      return calls === 1 ? Promise.reject(new ApiError('boom', 500, 'HTTP_500')) : Promise.resolve(page())
    })
    renderPage()
    const retry = await screen.findByRole('button', { name: i18n.t('content:error.retry') })
    fireEvent.click(retry)
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Delivery' })).toBeInTheDocument())
    expect(api.page).toHaveBeenCalledTimes(2)
  })
})

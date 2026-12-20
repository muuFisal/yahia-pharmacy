import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import { mapStorefrontSettings } from '../../settings/storefrontSettings.mapper'

vi.mock('../../catalog/api/catalog.api', () => ({
  catalogApi: { listProducts: vi.fn(), listCategories: vi.fn() },
}))
vi.mock('../../../dashboard/api/system.api', () => ({
  systemApi: { languages: vi.fn(() => Promise.reject(new Error('offline'))), enumOptions: vi.fn() },
}))

import { catalogApi } from '../../catalog/api/catalog.api'
import HomePage from './HomePage'

beforeEach(() => {
  vi.mocked(catalogApi.listProducts).mockReset().mockResolvedValue({ items: [], pagination: { total: 0, per_page: 8, current_page: 1, last_page: 1 } })
  vi.mocked(catalogApi.listCategories).mockReset().mockResolvedValue([])
})

describe('HomePage', () => {
  it('renders the sections in the order set in home.sections_order', () => {
    const settings = mapStorefrontSettings({
      home: {
        sections_order: ['trust_features', 'about', 'hero'],
        hero: { visible: true, title_line1: 'Hero title', title_line2: 'Two', highlights: [] },
        about: { visible: true, title: 'About title', stats: [], features: [] },
        trust_features: { visible: true, items: [{ icon: 'chat', title: 'Trust title', description: 'd' }] },
      },
    })
    const { container } = renderWithProviders(<HomePage />, { language: 'en', settings })
    const text = container.textContent ?? ''
    expect(screen.getByText('Trust title')).toBeInTheDocument()
    expect(text.indexOf('Trust title')).toBeLessThan(text.indexOf('About title'))
    expect(text.indexOf('About title')).toBeLessThan(text.indexOf('Hero title'))
  })
})

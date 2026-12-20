import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/renderWithProviders'
import type { ProductListQuery } from '../api/catalog.types'
import type { CatalogFilterOptions } from '../hooks/useCatalogFacets'
import { FiltersPanel } from './FiltersPanel'

const baseQuery: ProductListQuery = { dosageForms: [], targetGroups: [], offers: false, sort: 'best_sellers', page: 1, perPage: 12 }

function renderPanel(query: ProductListQuery, available: CatalogFilterOptions['available']) {
  renderWithProviders(
    <FiltersPanel query={query} setFilter={vi.fn()} setFilters={vi.fn()} reset={vi.fn()} resetCount={0} activeCount={0}
      categories={[]} priceBounds={null} available={available} />,
    { language: 'en' },
  )
  // The prescription switch: the group holding the "All" option of that section.
  return screen.getByRole('button', { name: 'All', pressed: query.prescription === undefined }).parentElement as HTMLElement
}

describe('FiltersPanel prescription switch', () => {
  it('uses three columns for All + OTC + Rx', () => {
    const grid = renderPanel(baseQuery, null)
    expect(grid.children).toHaveLength(3)
    expect(grid).toHaveClass('grid-cols-3')
  })

  it('uses two columns when only one kind is offered (the selected one), leaving no empty cell', () => {
    const grid = renderPanel(
      { ...baseQuery, prescription: 'otc' },
      { dosage_forms: [], target_groups: [], prescription: ['otc'], offers: false },
    )
    expect(grid.children).toHaveLength(2)
    expect(grid).toHaveClass('grid-cols-2')
    expect(grid).not.toHaveClass('grid-cols-3')
  })
})

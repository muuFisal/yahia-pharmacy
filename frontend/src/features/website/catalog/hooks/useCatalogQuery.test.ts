import { createElement, type ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigationType } from 'react-router-dom'
import { parseCatalogQuery, useCatalogQuery } from './useCatalogQuery'

const setup = (route: string, locked?: string) => {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(MemoryRouter, { initialEntries: [route] }, children)
  return renderHook(
    () => ({ catalog: useCatalogQuery(locked), search: useLocation().search, navType: useNavigationType() }),
    { wrapper },
  )
}

describe('useCatalogQuery', () => {
  it('parses the URL into a query', () => {
    const { result } = setup(
      '/products?category=pain&dosage=syrup_liquid,supplements&target=children&rx=otc&offers=1&min=10&max=99.50&q=%20panadol%20&sort=price_asc',
    )
    expect(result.current.catalog.query).toEqual({
      category: 'pain',
      dosageForms: ['syrup_liquid', 'supplements'],
      targetGroups: ['children'],
      prescription: 'otc',
      offers: true,
      minPrice: '10',
      maxPrice: '99.50',
      search: 'panadol',
      sort: 'price_asc',
      page: 1,
      perPage: 12,
    })
    // category, dosage, target, rx, offers, price (min+max count once), search
    expect(result.current.catalog.activeCount).toBe(7)
  })

  it('uses defaults for an empty URL', () => {
    const { result } = setup('/products')
    expect(result.current.catalog.query).toEqual({
      dosageForms: [],
      targetGroups: [],
      offers: false,
      sort: 'best_sellers',
      page: 1,
      perPage: 12,
    })
    expect(result.current.catalog.activeCount).toBe(0)
  })

  it('drops invalid values', () => {
    const { result } = setup(
      '/products?dosage=bogus,tablets_capsules&target=martians&rx=maybe&offers=yes&min=abc&max=-5&sort=rating&page=9',
    )
    const { query, activeCount } = result.current.catalog
    expect(query.dosageForms).toEqual(['tablets_capsules'])
    expect(query.targetGroups).toEqual([])
    expect(query.prescription).toBeUndefined()
    expect(query.offers).toBe(false)
    expect(query.minPrice).toBeUndefined()
    expect(query.maxPrice).toBeUndefined()
    expect(query.sort).toBe('best_sellers')
    expect(query.page).toBe(1)
    expect(activeCount).toBe(1)
  })

  it('ignores the page param and never writes it', () => {
    const { result } = setup('/products?page=3&sort=newest')
    expect(result.current.catalog.query.page).toBe(1)
    act(() => result.current.catalog.setFilter('offers', true))
    expect(result.current.catalog.query.offers).toBe(true)
    expect(new URLSearchParams(result.current.search).get('offers')).toBe('1')
    expect(new URLSearchParams(result.current.search).get('sort')).toBe('newest')
  })

  it('pushes a history entry for discrete filters and replaces it when asked', () => {
    const { result } = setup('/products')
    act(() => result.current.catalog.setFilter('offers', true))
    expect(result.current.navType).toBe('PUSH')
    act(() => result.current.catalog.setFilter('search', 'pan', { replace: true }))
    expect(result.current.navType).toBe('REPLACE')
    expect(result.current.catalog.query.search).toBe('pan')
  })

  it('removes a param when its value is cleared', () => {
    const { result } = setup('/products?category=pain&dosage=syrup_liquid')
    act(() => result.current.catalog.setFilter('dosageForms', []))
    act(() => result.current.catalog.setFilter('category', undefined))
    expect(result.current.search).toBe('')
  })

  it('reset clears every filter but keeps the sort', () => {
    const { result } = setup('/products?category=pain&offers=1&q=x&sort=newest')
    act(() => result.current.catalog.reset())
    expect(result.current.catalog.activeCount).toBe(0)
    expect(result.current.catalog.query.sort).toBe('newest')
    expect(result.current.catalog.query.category).toBeUndefined()
  })

  it('a locked category overrides the param, is not counted and survives reset', () => {
    const { result } = setup('/categories/pain?category=other&offers=1', 'pain')
    expect(result.current.catalog.query.category).toBe('pain')
    expect(result.current.catalog.activeCount).toBe(1)
    act(() => result.current.catalog.setFilter('category', 'other'))
    expect(result.current.catalog.query.category).toBe('pain')
    act(() => result.current.catalog.reset())
    expect(result.current.catalog.query.category).toBe('pain')
    expect(result.current.catalog.activeCount).toBe(0)
  })
})

describe('parseCatalogQuery hardening', () => {
  it('swaps an inverted price range', () => {
    const query = parseCatalogQuery(new URLSearchParams('min=500&max=20'))
    expect(query.minPrice).toBe('20')
    expect(query.maxPrice).toBe('500')
  })

  it('keeps a valid price range untouched', () => {
    const query = parseCatalogQuery(new URLSearchParams('min=20&max=500'))
    expect([query.minPrice, query.maxPrice]).toEqual(['20', '500'])
  })

  it('truncates the search term to 100 characters', () => {
    const query = parseCatalogQuery(new URLSearchParams(`q=${'a'.repeat(300)}`))
    expect(query.search).toHaveLength(100)
  })
})

import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { DosageForm, ProductListQuery, ProductSort, TargetGroup } from '../api/catalog.types'

export const PAGE_SIZE = 12
export const DEFAULT_SORT: ProductSort = 'best_sellers'

export const DOSAGE_FORMS: readonly DosageForm[] = [
  'tablets_capsules', 'syrup_liquid', 'cream_ointment', 'drops_spray', 'devices_supplies', 'supplements',
]
export const TARGET_GROUPS: readonly TargetGroup[] = ['everyone', 'adults', 'children', 'infants', 'women']
export const PRODUCT_SORTS: readonly ProductSort[] = ['best_sellers', 'newest', 'price_asc', 'price_desc', 'discount']

/** URL parameter names (kept short and stable: they are shared links). */
const PARAM = {
  category: 'category',
  dosage: 'dosage',
  target: 'target',
  prescription: 'rx',
  offers: 'offers',
  minPrice: 'min',
  maxPrice: 'max',
  search: 'q',
  sort: 'sort',
} as const

const SEARCH_MAX = 100
const PRICE = /^\d{1,7}(?:\.\d{1,2})?$/
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const oneOf = <T extends string>(allowed: readonly T[], value: string | null): T | undefined =>
  allowed.find((candidate) => candidate === value)

const list = <T extends string>(allowed: readonly T[], raw: string | null): T[] =>
  allowed.filter((candidate) => (raw ?? '').split(',').includes(candidate))

const price = (raw: string | null): string | undefined => (raw !== null && PRICE.test(raw) ? raw : undefined)

/** Pure URL -> query parsing: anything unknown or malformed is dropped. */
export function parseCatalogQuery(params: URLSearchParams, lockedCategory?: string): ProductListQuery {
  const category = lockedCategory ?? (SLUG.test(params.get(PARAM.category) ?? '') ? (params.get(PARAM.category) ?? undefined) : undefined)
  const search = params.get(PARAM.search)?.trim().slice(0, SEARCH_MAX)
  const query: ProductListQuery = {
    dosageForms: list(DOSAGE_FORMS, params.get(PARAM.dosage)),
    targetGroups: list(TARGET_GROUPS, params.get(PARAM.target)),
    offers: params.get(PARAM.offers) === '1',
    sort: oneOf(PRODUCT_SORTS, params.get(PARAM.sort)) ?? DEFAULT_SORT,
    page: 1,
    perPage: PAGE_SIZE,
  }
  if (category) query.category = category
  const prescription = oneOf(['otc', 'rx'] as const, params.get(PARAM.prescription))
  if (prescription) query.prescription = prescription
  const minPrice = price(params.get(PARAM.minPrice))
  const maxPrice = price(params.get(PARAM.maxPrice))
  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
    query.minPrice = maxPrice
    query.maxPrice = minPrice
  } else {
    if (minPrice) query.minPrice = minPrice
    if (maxPrice) query.maxPrice = maxPrice
  }
  if (search) query.search = search
  return query
}

/** Number of active filter groups (sort and page are not filters; a locked category is not counted). */
export function countActiveFilters(query: ProductListQuery, lockedCategory?: string): number {
  return [
    !lockedCategory && query.category !== undefined,
    query.dosageForms.length > 0,
    query.targetGroups.length > 0,
    query.prescription !== undefined,
    query.offers,
    query.minPrice !== undefined || query.maxPrice !== undefined,
    query.search !== undefined,
  ].filter(Boolean).length
}

export type CatalogFilterKey = Exclude<keyof ProductListQuery, 'page'>

const serialize = (next: Partial<ProductListQuery>, params: URLSearchParams): void => {
  const put = (key: string, value: string | undefined): void => {
    if (value === undefined || value === '') params.delete(key)
    else params.set(key, value)
  }
  if ('category' in next) put(PARAM.category, next.category)
  if ('dosageForms' in next) put(PARAM.dosage, next.dosageForms?.join(','))
  if ('targetGroups' in next) put(PARAM.target, next.targetGroups?.join(','))
  if ('prescription' in next) put(PARAM.prescription, next.prescription)
  if ('offers' in next) put(PARAM.offers, next.offers ? '1' : undefined)
  if ('minPrice' in next) put(PARAM.minPrice, next.minPrice)
  if ('maxPrice' in next) put(PARAM.maxPrice, next.maxPrice)
  if ('search' in next) put(PARAM.search, next.search?.trim())
  if ('sort' in next) put(PARAM.sort, next.sort === DEFAULT_SORT ? undefined : next.sort)
}

export interface CatalogUpdateOptions {
  /** Replace the current history entry instead of pushing one (search-as-you-type). */
  replace?: boolean
}

export interface CatalogQueryState {
  /** `page` is always 1 here: load more is kept in memory by `useProductList`, not in the URL. */
  query: ProductListQuery
  setFilter: <K extends CatalogFilterKey>(key: K, value: ProductListQuery[K], options?: CatalogUpdateOptions) => void
  /** Several filters in one URL update. */
  setFilters: (patch: Partial<Omit<ProductListQuery, 'page'>>, options?: CatalogUpdateOptions) => void
  reset: () => void
  /** Increments on every reset, so uncommitted local input can discard itself. */
  resetCount: number
  activeCount: number
}

/**
 * The catalog filter state, kept in the URL query string.
 * `lockedCategory` (category page) overrides the `category` param and can neither be changed nor counted.
 */
export function useCatalogQuery(lockedCategory?: string): CatalogQueryState {
  const [params, setParams] = useSearchParams()
  const [resetCount, setResetCount] = useState(0)

  const query = useMemo(() => parseCatalogQuery(params, lockedCategory), [params, lockedCategory])
  const activeCount = useMemo(() => countActiveFilters(query, lockedCategory), [query, lockedCategory])

  const setFilters = useCallback<CatalogQueryState['setFilters']>(
    (patch, options) => {
      const applied: Partial<ProductListQuery> = { ...patch }
      if (lockedCategory) delete applied.category
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          serialize(applied, next)
          return next
        },
        { replace: options?.replace === true },
      )
    },
    [lockedCategory, setParams],
  )

  const setFilter = useCallback<CatalogQueryState['setFilter']>(
    (key, value, options) => setFilters({ [key]: value } as Partial<ProductListQuery>, options),
    [setFilters],
  )

  const reset = useCallback(() => {
    setResetCount((n) => n + 1)
    setParams((current) => {
      const next = new URLSearchParams()
      const sort = current.get(PARAM.sort)
      if (sort) next.set(PARAM.sort, sort)
      return next
    })
  }, [setParams])

  return { query, setFilter, setFilters, reset, resetCount, activeCount }
}

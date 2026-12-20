import { apiClient, API_ENDPOINTS } from '@/lib/api'
import { toApiError } from '@/lib/api/errors'
import type { ApiResponse, PagedResult } from '@/types/api'
import type {
  CatalogFacets,
  ProductListQuery,
  StorefrontCategory,
  StorefrontProduct,
  StorefrontProductCard,
} from './catalog.types'

const EMPTY_PAGINATION = { total: 0, per_page: 12, current_page: 1, last_page: 1 }

/** `language` pins the response locale so a response fetched before a language switch is never reused. */
const localeHeaders = (language?: string): Record<string, string> | undefined =>
  language ? { 'Accept-Language': language } : undefined

async function read<T>(url: string, signal?: AbortSignal, language?: string): Promise<T> {
  try {
    const { data } = await apiClient.get<ApiResponse<T>>(url, { signal, headers: localeHeaders(language) })
    return data.data
  } catch (error) {
    throw toApiError(error)
  }
}

/** Maps the camelCase UI query onto the backend names; empty filters are omitted from the URL. */
export function toListParams(q: ProductListQuery): Record<string, unknown> {
  const params: Record<string, unknown> = { sort: q.sort, page: q.page, per_page: q.perPage }
  if (q.category) params.category = q.category
  if (q.dosageForms.length > 0) params.dosage_form = q.dosageForms
  if (q.targetGroups.length > 0) params.target_group = q.targetGroups
  if (q.prescription) params.prescription = q.prescription
  if (q.offers) params.offers = 1
  if (q.minPrice) params.min_price = q.minPrice
  if (q.maxPrice) params.max_price = q.maxPrice
  const search = q.search?.trim()
  if (search) params.search = search
  return params
}

export const catalogApi = {
  listProducts: async (q: ProductListQuery, signal?: AbortSignal, language?: string): Promise<PagedResult<StorefrontProductCard>> => {
    try {
      const { data } = await apiClient.get<ApiResponse<StorefrontProductCard[]>>(API_ENDPOINTS.STOREFRONT.PRODUCTS, {
        signal,
        headers: localeHeaders(language),
        params: toListParams(q),
      })
      return { items: data.data, pagination: data.pagination ?? EMPTY_PAGINATION }
    } catch (error) {
      throw toApiError(error)
    }
  },
  getProduct: (slug: string, signal?: AbortSignal, language?: string): Promise<StorefrontProduct> =>
    read<StorefrontProduct>(API_ENDPOINTS.STOREFRONT.PRODUCT(slug), signal, language),
  listCategories: (signal?: AbortSignal, language?: string): Promise<StorefrontCategory[]> =>
    read<StorefrontCategory[]>(API_ENDPOINTS.STOREFRONT.CATEGORIES, signal, language),
  getCategory: (slug: string, signal?: AbortSignal, language?: string): Promise<StorefrontCategory> =>
    read<StorefrontCategory>(API_ENDPOINTS.STOREFRONT.CATEGORY(slug), signal, language),
  /** Filter options, scoped to one category when `category` is set (so no offered option returns nothing). */
  getFacets: async (signal?: AbortSignal, language?: string, category?: string): Promise<CatalogFacets> => {
    try {
      const { data } = await apiClient.get<ApiResponse<CatalogFacets>>(API_ENDPOINTS.STOREFRONT.CATALOG_FACETS, {
        signal,
        headers: localeHeaders(language),
        params: category ? { category } : undefined,
      })
      return data.data
    } catch (error) {
      throw toApiError(error)
    }
  },
}

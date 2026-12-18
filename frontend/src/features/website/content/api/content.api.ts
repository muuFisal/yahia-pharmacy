import { apiClient, API_ENDPOINTS } from '@/lib/api'
import { toApiError } from '@/lib/api/errors'
import type { ApiResponse } from '@/types/api'
import type { ContentPageData, FaqGroup, PageLink } from './content.types'

async function read<T>(url: string, signal?: AbortSignal, language?: string): Promise<T> {
  try {
    const { data } = await apiClient.get<ApiResponse<T>>(url, {
      signal,
      headers: language ? { 'Accept-Language': language } : undefined,
    })
    return data.data
  } catch (error) {
    throw toApiError(error)
  }
}

export const contentApi = {
  /** `language` pins the response locale (a footer fetched before a language switch must not be reused). */
  pageLinks: (signal?: AbortSignal, language?: string): Promise<PageLink[]> =>
    read<PageLink[]>(API_ENDPOINTS.STOREFRONT.PAGES, signal, language),
  page: (slug: string, signal?: AbortSignal, language?: string): Promise<ContentPageData> =>
    read<ContentPageData>(API_ENDPOINTS.STOREFRONT.PAGE(slug), signal, language),
  faqs: (signal?: AbortSignal, language?: string): Promise<FaqGroup[]> =>
    read<FaqGroup[]>(API_ENDPOINTS.STOREFRONT.FAQS, signal, language),
}

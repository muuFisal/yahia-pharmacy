import { apiClient } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import { ADMIN_CONTENT_FAQS_ENDPOINTS, ADMIN_CONTENT_FAQ_CATEGORIES_ENDPOINTS } from '@/lib/api/dashboard.endpoints';
import type { ApiResponse, PagedResult } from '@/types/api';
import type { Faq, FaqBody, FaqCategory, FaqCategoryBody, FaqCategoryListParams, FaqListParams } from './faqs.types';

const EMPTY_PAGINATION = { total: 0, per_page: 15, current_page: 1, last_page: 1 };
const ALL_PAGE_SIZE = 100;
/** Mirrors the backend reorder request cap (`ids` max:500): 5 pages of 100. A longer listing counts as truncated and cannot be reordered. */
const REORDER_MAX_ITEMS = 500;
const MAX_PAGES = REORDER_MAX_ITEMS / ALL_PAGE_SIZE;
export const UNCATEGORIZED = 'none';

type Endpoints = typeof ADMIN_CONTENT_FAQS_ENDPOINTS;

async function call<T>(run: () => Promise<{ data: ApiResponse<T> }>): Promise<T> {
  try {
    return (await run()).data.data;
  } catch (error) {
    throw toApiError(error);
  }
}

async function page<T>(url: string, params: object): Promise<PagedResult<T>> {
  try {
    const { data } = await apiClient.get<ApiResponse<T[]>>(url, { params });
    return { items: data.data, pagination: data.pagination ?? EMPTY_PAGINATION };
  } catch (error) {
    throw toApiError(error);
  }
}

/**
 * Every page of a listing (reorder needs the complete set), collapsed into one result with `last_page` 1.
 * When the page cap is hit first, the real `last_page` (> 1) is kept so callers can tell the set is truncated.
 */
async function allPages<T>(url: string, params: object, firstPage?: PagedResult<T>): Promise<PagedResult<T>> {
  const items: T[] = [];
  let lastPage = 1;
  for (let current = 1; current <= MAX_PAGES; current += 1) {
    const result =
      current === 1 && firstPage ? firstPage : await page<T>(url, { ...params, page: current, per_page: ALL_PAGE_SIZE });
    items.push(...result.items);
    lastPage = result.pagination.last_page;
    if (current >= lastPage) break;
  }
  const truncated = lastPage > MAX_PAGES;
  return {
    items,
    pagination: { total: items.length, per_page: Math.max(items.length, 1), current_page: 1, last_page: truncated ? lastPage : 1 },
  };
}

/** True when a fully loaded list stopped at the page cap, so it is not the complete group. */
export const isTruncated = (pagination: { last_page: number }): boolean => pagination.last_page > 1;

function crud<T, B>(E: Endpoints) {
  return {
    get: (id: number) => call(() => apiClient.get<ApiResponse<T>>(E.ITEM(id))),
    create: (body: B) => call(() => apiClient.post<ApiResponse<T>>(E.LIST, body)),
    update: (id: number, body: B) => call(() => apiClient.put<ApiResponse<T>>(E.ITEM(id), body)),
    remove: (id: number) => call(() => apiClient.delete<ApiResponse<unknown>>(E.ITEM(id))),
    restore: (id: number) => call(() => apiClient.post<ApiResponse<T>>(E.RESTORE(id))),
    forceDelete: (id: number) => call(() => apiClient.delete<ApiResponse<unknown>>(E.FORCE(id))),
    reorder: (ids: number[]) => call(() => apiClient.post<ApiResponse<unknown>>(E.REORDER, { ids })),
  };
}

export const faqsApi = {
  ...crud<Faq, FaqBody>(ADMIN_CONTENT_FAQS_ENDPOINTS),
  /**
   * A category filter loads the whole category (so it can be reordered); otherwise the list is paged. A category
   * too large to load whole (over the reorder cap) falls back to ordinary pages, so every item stays reachable
   * through the pagination (its `last_page > 1` also marks it as truncated: no reordering). The first request
   * (page 1 of 100) already tells which case applies; in the paged case its leading rows ARE page 1 (same order,
   * `per_page` is at most 100), so page 1 is never requested twice and the pages 2..5 are skipped.
   */
  list: async (params: FaqListParams): Promise<PagedResult<Faq>> => {
    const { category, ...rest } = params;
    const url = ADMIN_CONTENT_FAQS_ENDPOINTS.LIST;
    if (!category) return page<Faq>(url, rest);
    const filters = {
      status: rest.status,
      ...(rest.search ? { search: rest.search } : {}),
      faq_category_id: category === UNCATEGORIZED ? UNCATEGORIZED : Number(category),
    };
    const paged = (pageNumber: number) => page<Faq>(url, { ...filters, page: pageNumber, per_page: rest.per_page });
    // Page 2+ only exists in the truncated (paged) mode.
    if ((rest.page ?? 1) > 1) return paged(rest.page ?? 1);
    const first = await page<Faq>(url, { ...filters, page: 1, per_page: ALL_PAGE_SIZE });
    if (first.pagination.last_page <= MAX_PAGES) return allPages<Faq>(url, filters, first);
    const perPage = rest.per_page;
    if (perPage < 1 || perPage > ALL_PAGE_SIZE) return paged(1);
    const total = first.pagination.total;
    return {
      items: first.items.slice(0, perPage),
      pagination: { total, per_page: perPage, current_page: 1, last_page: Math.max(1, Math.ceil(total / perPage)) },
    };
  },
};

export const faqCategoriesApi = {
  ...crud<FaqCategory, FaqCategoryBody>(ADMIN_CONTENT_FAQ_CATEGORIES_ENDPOINTS),
  /** Categories are few and reorderable, so the list always loads whole. */
  list: (params: FaqCategoryListParams): Promise<PagedResult<FaqCategory>> => {
    const filters = { status: params.status, ...(params.search ? { search: params.search } : {}) };
    return allPages<FaqCategory>(ADMIN_CONTENT_FAQ_CATEGORIES_ENDPOINTS.LIST, filters);
  },
};

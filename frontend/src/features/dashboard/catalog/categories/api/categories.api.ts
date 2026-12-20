import { apiClient } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import { ADMIN_CATALOG_CATEGORIES_ENDPOINTS as E } from '@/lib/api/dashboard.endpoints';
import type { ApiResponse, PagedResult } from '@/types/api';
import type { Category, CategoryListParams } from './categories.types';

/** The backend caps `per_page` at 100; categories are few and reorderable, so one full page is loaded. */
const PAGE_SIZE = 100;
const EMPTY_PAGINATION = { total: 0, per_page: PAGE_SIZE, current_page: 1, last_page: 1 };
const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } };

async function call<T>(run: () => Promise<{ data: ApiResponse<T> }>): Promise<T> {
  try {
    return (await run()).data.data;
  } catch (error) {
    throw toApiError(error);
  }
}

/** True when the listing holds more rows than one page, so it is not the complete set and cannot be reordered. */
export const isTruncated = (pagination: { last_page: number }): boolean => pagination.last_page > 1;

/** Page cap of `listAll`: 5 pages of 100, like the FAQ admin listings. */
const MAX_PAGES = 5;

export const categoriesApi = {
  /** Every non-trashed category (for selects); `truncated` is true when the page cap stopped the load. */
  listAll: async (): Promise<{ items: Category[]; truncated: boolean }> => {
    const items: Category[] = [];
    let lastPage = 1;
    for (let current = 1; current <= MAX_PAGES; current += 1) {
      try {
        const { data } = await apiClient.get<ApiResponse<Category[]>>(E.LIST, { params: { status: 'active', per_page: PAGE_SIZE, page: current } });
        items.push(...data.data);
        lastPage = data.pagination?.last_page ?? 1;
      } catch (error) {
        throw toApiError(error);
      }
      if (current >= lastPage) break;
    }
    return { items, truncated: lastPage > MAX_PAGES };
  },
  list: async (params: CategoryListParams): Promise<PagedResult<Category>> => {
    try {
      const query = { status: params.status, per_page: PAGE_SIZE, ...(params.search ? { search: params.search } : {}) };
      const { data } = await apiClient.get<ApiResponse<Category[]>>(E.LIST, { params: query });
      return { items: data.data, pagination: data.pagination ?? EMPTY_PAGINATION };
    } catch (error) {
      throw toApiError(error);
    }
  },
  get: (id: number) => call(() => apiClient.get<ApiResponse<Category>>(E.ITEM(id))),
  /** Multipart: the image travels with the fields. */
  create: (body: FormData) => call(() => apiClient.post<ApiResponse<Category>>(E.LIST, body, MULTIPART)),
  /** The backend updates through POST so a multipart body can carry the image. */
  update: (id: number, body: FormData) => call(() => apiClient.post<ApiResponse<Category>>(E.ITEM(id), body, MULTIPART)),
  remove: (id: number) => call(() => apiClient.delete<ApiResponse<unknown>>(E.ITEM(id))),
  restore: (id: number) => call(() => apiClient.post<ApiResponse<Category>>(E.RESTORE(id))),
  forceDelete: (id: number) => call(() => apiClient.delete<ApiResponse<unknown>>(E.FORCE(id))),
  reorder: (ids: number[]) => call(() => apiClient.post<ApiResponse<unknown>>(E.REORDER, { ids })),
};

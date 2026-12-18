import { apiClient } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import { ADMIN_CONTENT_PAGES_ENDPOINTS as E } from '@/lib/api/dashboard.endpoints';
import type { ApiResponse, PagedResult } from '@/types/api';
import type { ContentPage, PageListParams } from './pages.types';

const EMPTY_PAGINATION = { total: 0, per_page: 15, current_page: 1, last_page: 1 };
const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } };

async function call<T>(run: () => Promise<{ data: ApiResponse<T> }>): Promise<T> {
  try {
    return (await run()).data.data;
  } catch (error) {
    throw toApiError(error);
  }
}

export const pagesApi = {
  list: async (params: PageListParams): Promise<PagedResult<ContentPage>> => {
    try {
      const { data } = await apiClient.get<ApiResponse<ContentPage[]>>(E.LIST, { params });
      return { items: data.data, pagination: data.pagination ?? EMPTY_PAGINATION };
    } catch (error) {
      throw toApiError(error);
    }
  },
  get: (id: number) => call(() => apiClient.get<ApiResponse<ContentPage>>(E.ITEM(id))),
  /** Multipart: the OG image travels with the fields. */
  create: (body: FormData) => call(() => apiClient.post<ApiResponse<ContentPage>>(E.LIST, body, MULTIPART)),
  /** The backend updates through POST so a multipart body can carry the image. */
  update: (id: number, body: FormData) => call(() => apiClient.post<ApiResponse<ContentPage>>(E.ITEM(id), body, MULTIPART)),
  remove: (id: number) => call(() => apiClient.delete<ApiResponse<unknown>>(E.ITEM(id))),
  restore: (id: number) => call(() => apiClient.post<ApiResponse<ContentPage>>(E.RESTORE(id))),
  forceDelete: (id: number) => call(() => apiClient.delete<ApiResponse<unknown>>(E.FORCE(id))),
};

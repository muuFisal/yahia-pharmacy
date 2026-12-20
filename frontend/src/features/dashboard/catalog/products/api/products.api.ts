import { apiClient } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import { ADMIN_CATALOG_PRODUCTS_ENDPOINTS as E } from '@/lib/api/dashboard.endpoints';
import type { ApiResponse, PagedResult } from '@/types/api';
import { toFormData } from '@/features/dashboard/settings/api/settings.payload';
import type { Product, ProductGalleryImage, ProductListParams, ProductMetrics } from './products.types';

const PAGE_SIZE = 15;
const EMPTY_PAGINATION = { total: 0, per_page: PAGE_SIZE, current_page: 1, last_page: 1 };
const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } };

async function call<T>(run: () => Promise<{ data: ApiResponse<T> }>): Promise<T> {
  try {
    return (await run()).data.data;
  } catch (error) {
    throw toApiError(error);
  }
}

/** Only the filters that are set travel; booleans go as 1/0 because the backend rejects the string "true". */
function toQuery({ status, page, filters }: ProductListParams): Record<string, string | number> {
  const query: Record<string, string | number> = { status, page, per_page: PAGE_SIZE };
  if (filters.search.trim()) query.search = filters.search.trim();
  if (filters.category_id) query.category_id = Number(filters.category_id);
  if (filters.is_active) query.is_active = Number(filters.is_active);
  if (filters.in_stock) query.in_stock = Number(filters.in_stock);
  if (filters.offers) query.offers = Number(filters.offers);
  return query;
}

export const productsApi = {
  list: async (params: ProductListParams, signal?: AbortSignal): Promise<PagedResult<Product>> => {
    try {
      const { data } = await apiClient.get<ApiResponse<Product[]>>(E.LIST, { params: toQuery(params), signal });
      return { items: data.data, pagination: data.pagination ?? EMPTY_PAGINATION };
    } catch (error) {
      throw toApiError(error);
    }
  },
  metrics: () => call(() => apiClient.get<ApiResponse<ProductMetrics>>(E.METRICS)),
  get: (id: number) => call(() => apiClient.get<ApiResponse<Product>>(E.ITEM(id))),
  /** Multipart: the main image travels with the fields. */
  create: (body: FormData) => call(() => apiClient.post<ApiResponse<Product>>(E.LIST, body, MULTIPART)),
  /** The backend updates through POST so a multipart body can carry the image. */
  update: (id: number, body: FormData) => call(() => apiClient.post<ApiResponse<Product>>(E.ITEM(id), body, MULTIPART)),
  remove: (id: number) => call(() => apiClient.delete<ApiResponse<unknown>>(E.ITEM(id))),
  restore: (id: number) => call(() => apiClient.post<ApiResponse<Product>>(E.RESTORE(id))),
  forceDelete: (id: number) => call(() => apiClient.delete<ApiResponse<unknown>>(E.FORCE(id))),
  /** Returns only the newly created gallery rows. */
  uploadImages: (id: number, files: File[]) =>
    call(() => apiClient.post<ApiResponse<ProductGalleryImage[]>>(E.IMAGES(id), toFormData({ images: files }), MULTIPART)),
  /** Returns the whole gallery in its new order. */
  reorderImages: (id: number, ids: number[]) =>
    call(() => apiClient.post<ApiResponse<ProductGalleryImage[]>>(E.IMAGES_REORDER(id), { ids })),
  removeImage: (id: number, imageId: number) => call(() => apiClient.delete<ApiResponse<unknown>>(E.IMAGE(id, imageId))),
};

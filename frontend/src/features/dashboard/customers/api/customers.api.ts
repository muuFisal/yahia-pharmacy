import { apiClient } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import { ADMIN_CUSTOMERS_ENDPOINTS as E } from '@/lib/api/dashboard.endpoints';
import type { ApiResponse, PagedResult, Pagination } from '@/types/api';
import type { CustomerDetails, CustomerListItem, CustomerListParams } from './customers.types';

export const CUSTOMERS_PAGE_SIZE = 15;
const EMPTY_PAGINATION: Pagination = { total: 0, per_page: CUSTOMERS_PAGE_SIZE, current_page: 1, last_page: 1 };

/** Only what is set travels; `direction` is sent only together with a `sort`. */
function toQuery({ page, filters }: CustomerListParams): Record<string, string | number> {
  const query: Record<string, string | number> = { page, per_page: CUSTOMERS_PAGE_SIZE };
  if (filters.search.trim()) query.search = filters.search.trim();
  if (filters.sort) {
    query.sort = filters.sort;
    query.direction = filters.direction;
  }
  return query;
}

export const customersApi = {
  list: async (params: CustomerListParams): Promise<PagedResult<CustomerListItem>> => {
    try {
      const { data } = await apiClient.get<ApiResponse<CustomerListItem[]>>(E.LIST, { params: toQuery(params) });
      return { items: data.data, pagination: data.pagination ?? EMPTY_PAGINATION };
    } catch (error) {
      throw toApiError(error);
    }
  },
  /** The customer and page `page` of their orders. */
  get: async (id: number, page: number): Promise<{ customer: CustomerDetails; pagination: Pagination }> => {
    try {
      const { data } = await apiClient.get<ApiResponse<CustomerDetails>>(E.ITEM(id), { params: { page, per_page: CUSTOMERS_PAGE_SIZE } });
      return { customer: data.data, pagination: data.pagination ?? EMPTY_PAGINATION };
    } catch (error) {
      throw toApiError(error);
    }
  },
};

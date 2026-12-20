import { apiClient } from '@/lib/api';
import { ApiError, toApiError } from '@/lib/api/errors';
import { ADMIN_ORDERS_ENDPOINTS as E } from '@/lib/api/dashboard.endpoints';
import type { ApiResponse, PagedResult } from '@/types/api';
import type { AdminOrder, ManualOrderBody, OrderListItem, OrderListParams, OrderMetrics, UpdateOrderBody } from './orders.types';

export const ORDERS_PAGE_SIZE = 15;
const EMPTY_PAGINATION = { total: 0, per_page: ORDERS_PAGE_SIZE, current_page: 1, last_page: 1 };

/** A failed order request with the business `data.code` of a 422 (`ORDER_NOT_EDITABLE`, `PRODUCTS_UNAVAILABLE`, ...). */
export class OrderRequestError extends ApiError {
  /** `data.code` of the response, or null when the backend sent none. */
  orderCode: string | null;
  /** Lines of a `PRODUCTS_UNAVAILABLE` rejection. */
  unavailableProductIds: number[];

  constructor(base: ApiError, orderCode: string | null, unavailableProductIds: number[]) {
    super(base.message, base.status, base.code, base.fields, base.retryAfter);
    this.name = 'OrderRequestError';
    this.orderCode = orderCode;
    this.unavailableProductIds = unavailableProductIds;
  }
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

function toOrderError(error: unknown): ApiError {
  const base = toApiError(error);
  const body = asRecord(asRecord((error as { response?: unknown } | null)?.response)?.data);
  const data = asRecord(body?.data);
  if (data === null) return base;
  const lines = Array.isArray(data.lines) ? data.lines.map(asRecord) : [];
  const ids = lines.flatMap((line) => (line !== null && Number.isFinite(Number(line.product_id)) ? [Number(line.product_id)] : []));
  return new OrderRequestError(base, typeof data.code === 'string' ? data.code : null, ids);
}

async function call<T>(run: () => Promise<{ data: ApiResponse<T> }>): Promise<T> {
  try {
    return (await run()).data.data;
  } catch (error) {
    throw toApiError(error);
  }
}

/** Like `call`, but a rejection keeps its business code (see `OrderRequestError`). */
async function callOrder<T>(run: () => Promise<{ data: ApiResponse<T> }>): Promise<T> {
  try {
    return (await run()).data.data;
  } catch (error) {
    throw toOrderError(error);
  }
}

/** Only the filters that are set travel. Dates are already `YYYY-MM-DD`. */
function toQuery({ page, filters }: OrderListParams): Record<string, string | number> {
  const query: Record<string, string | number> = { page, per_page: ORDERS_PAGE_SIZE };
  if (filters.orderStatus) query.status = filters.orderStatus;
  if (filters.search.trim()) query.search = filters.search.trim();
  if (filters.source) query.source = filters.source;
  if (filters.date_from) query.date_from = filters.date_from;
  if (filters.date_to) query.date_to = filters.date_to;
  return query;
}

export const ordersApi = {
  list: async (params: OrderListParams): Promise<PagedResult<OrderListItem>> => {
    try {
      const { data } = await apiClient.get<ApiResponse<OrderListItem[]>>(E.LIST, { params: toQuery(params) });
      return { items: data.data, pagination: data.pagination ?? EMPTY_PAGINATION };
    } catch (error) {
      throw toApiError(error);
    }
  },
  metrics: () => call(() => apiClient.get<ApiResponse<OrderMetrics>>(E.METRICS)),
  /** The badge poll; the signal lets the poller cancel a request that is still in flight. */
  newCount: async (signal?: AbortSignal): Promise<number> => {
    const data = await call(() => apiClient.get<ApiResponse<{ count: number }>>(E.NEW_COUNT, { signal }));
    return data.count;
  },
  get: (id: number) => call(() => apiClient.get<ApiResponse<AdminOrder>>(E.ITEM(id))),
  update: (id: number, body: UpdateOrderBody) => callOrder(() => apiClient.put<ApiResponse<AdminOrder>>(E.ITEM(id), body)),
  confirm: (id: number) => callOrder(() => apiClient.post<ApiResponse<AdminOrder>>(E.CONFIRM(id))),
  deliver: (id: number) => callOrder(() => apiClient.post<ApiResponse<AdminOrder>>(E.DELIVER(id))),
  cancel: (id: number, reason: string) => callOrder(() => apiClient.post<ApiResponse<AdminOrder>>(E.CANCEL(id), { reason })),
  /** `idempotencyKey` makes a retry of the same body return the same order instead of a second one. */
  createManual: (body: ManualOrderBody, idempotencyKey: string) =>
    callOrder(() => apiClient.post<ApiResponse<AdminOrder>>(E.LIST, body, { headers: { 'Idempotency-Key': idempotencyKey } })),
};

import type { OrderListItem } from '@/features/dashboard/orders/api/orders.types';

/** The only columns `GET /admin/customers` can be sorted by (anything else is a 422). */
export const CUSTOMER_SORT_KEYS = ['name', 'phone', 'orders_count', 'delivered_count', 'delivered_total', 'last_order_at'] as const;
export type CustomerSortKey = (typeof CUSTOMER_SORT_KEYS)[number];
/** Counts, money and dates: the interesting end is the biggest / most recent, so these sort descending first. */
export const DESC_FIRST_SORT_KEYS: readonly CustomerSortKey[] = ['orders_count', 'delivered_count', 'delivered_total', 'last_order_at'];
export type SortDirection = 'asc' | 'desc';

/** One row of `GET /admin/customers` (`CustomerListResource`). Totals count delivered orders only; money is a decimal string. */
export interface CustomerListItem {
  id: number;
  name: string;
  /** E.164, e.g. `+2010XXXXXXXX`. */
  phone: string;
  orders_count: number;
  delivered_count: number;
  delivered_total: string;
  last_order_at: string | null;
  created_at: string | null;
}

/** `GET /admin/customers/{id}`: the customer plus one page of their orders (pagination comes beside `data`). */
export interface CustomerDetails extends CustomerListItem {
  last_address: string | null;
  orders: OrderListItem[];
}

export interface CustomerFilters {
  search: string;
  sort: CustomerSortKey | '';
  direction: SortDirection;
}

export const NO_CUSTOMER_FILTERS: CustomerFilters = { search: '', sort: '', direction: 'asc' };

export interface CustomerListParams {
  page: number;
  filters: CustomerFilters;
}

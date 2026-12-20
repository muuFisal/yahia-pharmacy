export type OrderStatusValue = 'new' | 'confirmed' | 'delivered' | 'cancelled';
export type OrderSourceValue = 'website' | 'manual';

export const ORDER_STATUSES: OrderStatusValue[] = ['new', 'confirmed', 'delivered', 'cancelled'];
export const ORDER_SOURCES: OrderSourceValue[] = ['website', 'manual'];

/** One row of `GET /admin/orders` (`OrderListResource`). Money is a decimal string. */
export interface OrderListItem {
  id: number;
  number: string;
  status: { value: OrderStatusValue; label: string };
  source: OrderSourceValue;
  customer_name: string;
  customer_phone: string;
  items_count: number;
  total: string;
  created_at: string;
}

/** `GET /admin/orders/metrics` (needs `view_stats`). The revenue is a decimal string. */
export interface OrderMetrics {
  today_count: number;
  new_count: number;
  delivered_this_month: number;
  delivered_revenue_this_month: string;
}

/** The list filters. Empty string means "not set". Dates are `YYYY-MM-DD`. */
export interface OrderFilters {
  /** '' = every status (the "All" tab). Named apart from the list hook's own `status` scope; sent as `status`. */
  orderStatus: '' | OrderStatusValue;
  search: string;
  source: '' | OrderSourceValue;
  date_from: string;
  date_to: string;
}

export const NO_ORDER_FILTERS: OrderFilters = { orderStatus: '', search: '', source: '', date_from: '', date_to: '' };

export interface OrderListParams {
  page: number;
  filters: OrderFilters;
}

export type OrderDiscountType = 'fixed' | 'percent';

export interface OrderActor {
  id: number;
  name: string;
}

/** One line of `OrderItemResource`. `product_id` is null once the product was deleted. */
export interface AdminOrderItem {
  id: number;
  product_id: number | null;
  name_display: string;
  unit_price: string;
  quantity: number;
  line_total: string;
  requires_prescription: boolean;
  /** Information for the admin: the product would be accepted on a new order today. */
  product_available: boolean;
}

/** `OrderResource` (details). Money is a decimal string. */
export interface AdminOrder {
  id: number;
  number: string;
  status: { value: OrderStatusValue; label: string };
  source: OrderSourceValue;
  created_by: OrderActor | null;
  customer: { id: number | null; name: string; phone: string };
  whatsapp_url: string;
  address: string;
  notes: string | null;
  admin_notes: string | null;
  items: AdminOrderItem[];
  subtotal: string;
  discount_type: OrderDiscountType | null;
  discount_value: string | null;
  discount_amount: string;
  delivery_fee: string;
  total: string;
  cancel_reason: string | null;
  timeline: {
    created_at: string | null;
    confirmed_at: string | null;
    confirmed_by: OrderActor | null;
    delivered_at: string | null;
    delivered_by: OrderActor | null;
    cancelled_at: string | null;
    cancelled_by: OrderActor | null;
  };
  /** What the status machine allows; filtering by the viewer's permissions is the screen's job. */
  allowed_transitions: OrderStatusValue[];
  created_at: string | null;
  updated_at: string | null;
}

/** An edit line: a kept line is named by `order_item_id`, a new one by `product_id`, never both. */
export type OrderEditLine = { order_item_id: number; quantity: number } | { product_id: number; quantity: number };

/** `PUT /admin/orders/{id}`: the whole editable section. Discount type and value travel together (both null = none). */
export interface UpdateOrderBody {
  items: OrderEditLine[];
  discount_type: OrderDiscountType | null;
  discount_value: string | null;
  delivery_fee: string;
  address: string;
  notes: string | null;
  admin_notes: string | null;
}

/** `POST /admin/orders` (manual order). `delivery_fee` is omitted to let the backend use its default. */
export interface ManualOrderBody {
  name: string;
  phone: string;
  address: string;
  notes: string | null;
  items: { product_id: number; quantity: number }[];
  discount_type: OrderDiscountType | null;
  discount_value: string | null;
  delivery_fee?: string;
  admin_notes: string | null;
}

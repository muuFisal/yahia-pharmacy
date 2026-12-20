import type { PlacedOrder } from '../api/orders.types'

export const LAST_ORDER_KEY = 'last_order_v1'

export interface LastOrder {
  order: PlacedOrder
  /** Ready-made WhatsApp link, or null when no orders number is configured. */
  waUrl: string | null
}

export function saveLastOrder(value: LastOrder): void {
  try {
    sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(value))
  } catch {
    // Private mode / quota: the success page then redirects to the cart, the order itself is already recorded.
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isString = (value: unknown): value is string => typeof value === 'string'

function isPlacedOrderShape(order: Record<string, unknown>): boolean {
  const customer = order.customer
  if (!isString(order.number) || !isRecord(customer)) return false
  if (!isString(customer.name) || !isString(customer.phone) || !isString(customer.address)) return false
  if (!isString(order.subtotal) || !isString(order.delivery_fee) || !isString(order.total) || !isString(order.currency_label_display)) return false
  if (!Array.isArray(order.lines)) return false
  return order.lines.every(
    (line) =>
      isRecord(line) && isString(line.name_display) && typeof line.quantity === 'number' && isString(line.unit_price) && isString(line.line_total),
  )
}

/** Shape-checks an untrusted value (storage or router state) into a LastOrder; anything unexpected is null. */
export function parseLastOrder(value: unknown): LastOrder | null {
  if (!isRecord(value) || !isRecord(value.order) || !isPlacedOrderShape(value.order)) return null
  const waUrl = value.waUrl ?? null
  if (waUrl !== null && !(isString(waUrl) && waUrl.startsWith('https://wa.me/'))) return null
  return { order: value.order as unknown as PlacedOrder, waUrl }
}

export function loadLastOrder(): LastOrder | null {
  try {
    const raw = sessionStorage.getItem(LAST_ORDER_KEY)
    return raw ? parseLastOrder(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function clearLastOrder(): void {
  try {
    sessionStorage.removeItem(LAST_ORDER_KEY)
  } catch {
    // Nothing to clear.
  }
}

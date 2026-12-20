import axios from 'axios'
import { apiClient, API_ENDPOINTS } from '@/lib/api'
import { toApiError } from '@/lib/api/errors'
import type { ApiResponse } from '@/types/api'
import type { OrderRejection, PlaceOrderBody, PlacedOrder } from './orders.types'

export const PLACE_ORDER_TIMEOUT_MS = 15_000

/** Thrown by `ordersApi.place`; `rejection` says what the screen should do next. */
export class OrderRejectedError extends Error {
  rejection: OrderRejection

  constructor(rejection: OrderRejection) {
    super('message' in rejection ? rejection.message : 'ORDER_NOT_CONFIRMED')
    this.name = 'OrderRejectedError'
    this.rejection = rejection
  }
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null

const str = (value: unknown): string => (typeof value === 'string' ? value : '')

const records = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.map(asRecord).filter((r): r is Record<string, unknown> => r !== null) : []

/** Maps a failed request onto the typed rejection. Anything that is not a clean business 422 is "unrecorded-eligible". */
export function classifyOrderFailure(error: unknown): OrderRejection {
  const apiError = toApiError(error)
  if (apiError.status === 409) return { kind: 'unrecorded-eligible', conflict: true }
  if (apiError.status !== 422) return { kind: 'unrecorded-eligible' }

  const body = asRecord(asRecord((error as { response?: unknown }).response)?.data)
  const data = asRecord(body?.data)
  const code = str(data?.code) || str(body?.code)
  const message = apiError.message

  switch (code) {
    case 'PRICE_CHANGED':
      return {
        kind: 'price-changed',
        message,
        lines: records(data?.lines).map((line) => ({
          productId: Number(line.product_id),
          expectedUnitPrice: str(line.expected_unit_price),
          unitPrice: str(line.unit_price),
        })),
      }
    case 'PRODUCTS_UNAVAILABLE':
      return {
        kind: 'unavailable',
        message,
        lines: records(data?.lines).map((line) => ({
          productId: Number(line.product_id),
          reason: line.reason === 'out_of_stock' ? 'out_of_stock' : 'hidden',
        })),
      }
    case 'ORDERS_DISABLED':
      return { kind: 'orders-disabled', message }
    case 'BELOW_MINIMUM':
      return { kind: 'below-minimum', message, minimum: String(data?.minimum ?? ''), subtotal: String(data?.subtotal ?? '') }
    default:
      return { kind: 'validation', message, fields: apiError.fields }
  }
}

export const ordersApi = {
  /**
   * Places the order. `idempotencyKey` makes a retry of the same cart return the same order instead of a second one.
   * Rejects with `OrderRejectedError`; a caller-cancelled request rejects with the original cancellation error.
   */
  place: async (body: PlaceOrderBody, idempotencyKey: string, signal?: AbortSignal): Promise<PlacedOrder> => {
    try {
      const { data } = await apiClient.post<ApiResponse<PlacedOrder>>(API_ENDPOINTS.STOREFRONT.ORDERS, body, {
        signal,
        timeout: PLACE_ORDER_TIMEOUT_MS,
        headers: { 'Idempotency-Key': idempotencyKey },
      })
      return data.data
    } catch (error) {
      if (axios.isCancel(error)) throw error
      throw new OrderRejectedError(classifyOrderFailure(error))
    }
  },
}

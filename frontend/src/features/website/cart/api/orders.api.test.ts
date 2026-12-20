import { afterEach, describe, expect, it, vi } from 'vitest'
import axios, { AxiosError, type AxiosResponse } from 'axios'
import { apiClient } from '@/lib/api'
import { OrderRejectedError, ordersApi, PLACE_ORDER_TIMEOUT_MS } from './orders.api'
import type { OrderRejection, PlaceOrderBody } from './orders.types'
import { placedOrder } from '../test/orderFixtures'

const body: PlaceOrderBody = {
  name: 'Mona Ali', phone: '01012345678', address: '12 Nile St', items: [{ product_id: 1, quantity: 1, expected_unit_price: '80.00' }],
}

const httpError = (status: number, data: unknown): AxiosError =>
  new AxiosError('failed', 'ERR_BAD_REQUEST', undefined, undefined, { status, data, headers: {}, statusText: '', config: {} } as AxiosResponse)

const rejectionOf = async (promise: Promise<unknown>): Promise<OrderRejection> => {
  try {
    await promise
  } catch (error) {
    expect(error).toBeInstanceOf(OrderRejectedError)
    return (error as OrderRejectedError).rejection
  }
  throw new Error('expected a rejection')
}

afterEach(() => vi.restoreAllMocks())

describe('ordersApi.place', () => {
  it('posts the body with the Idempotency-Key and the 15 s timeout and returns the order', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { data: placedOrder() } })
    const order = await ordersApi.place(body, 'key-12345678')
    expect(order.number).toBe('YP-000123')
    expect(post).toHaveBeenCalledWith('/v1/storefront/orders', body, expect.objectContaining({
      timeout: PLACE_ORDER_TIMEOUT_MS,
      headers: { 'Idempotency-Key': 'key-12345678' },
    }))
  })

  it('maps PRICE_CHANGED with its per-line diff', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValue(httpError(422, {
      code: 'PRICE_CHANGED', message: 'Prices changed',
      data: { code: 'PRICE_CHANGED', lines: [{ product_id: 5, expected_unit_price: '80.00', unit_price: '90.00' }] },
    }))
    expect(await rejectionOf(ordersApi.place(body, 'key-12345678'))).toEqual({
      kind: 'price-changed', message: 'Prices changed', lines: [{ productId: 5, expectedUnitPrice: '80.00', unitPrice: '90.00' }],
    })
  })

  it('maps PRODUCTS_UNAVAILABLE, ORDERS_DISABLED and BELOW_MINIMUM', async () => {
    const post = vi.spyOn(apiClient, 'post')
    post.mockRejectedValueOnce(httpError(422, {
      code: 'PRODUCTS_UNAVAILABLE', message: 'm',
      data: { code: 'PRODUCTS_UNAVAILABLE', lines: [{ product_id: 5, reason: 'out_of_stock' }, { product_id: 6, reason: 'hidden' }] },
    }))
    expect(await rejectionOf(ordersApi.place(body, 'key-12345678'))).toEqual({
      kind: 'unavailable', message: 'm', lines: [{ productId: 5, reason: 'out_of_stock' }, { productId: 6, reason: 'hidden' }],
    })

    post.mockRejectedValueOnce(httpError(422, { code: 'ORDERS_DISABLED', message: 'closed', data: { code: 'ORDERS_DISABLED' } }))
    expect(await rejectionOf(ordersApi.place(body, 'key-12345678'))).toEqual({ kind: 'orders-disabled', message: 'closed' })

    post.mockRejectedValueOnce(httpError(422, { code: 'BELOW_MINIMUM', message: 'low', data: { code: 'BELOW_MINIMUM', minimum: '200.00', subtotal: '80.00' } }))
    expect(await rejectionOf(ordersApi.place(body, 'key-12345678'))).toEqual({
      kind: 'below-minimum', message: 'low', minimum: '200.00', subtotal: '80.00',
    })
  })

  it('maps a field validation 422 onto the errors bag', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValue(httpError(422, {
      code: 'VALIDATION_ERROR', message: 'Invalid', data: [], errors: { phone: ['Bad phone'] },
    }))
    expect(await rejectionOf(ordersApi.place(body, 'key-12345678'))).toEqual({
      kind: 'validation', message: 'Invalid', fields: { phone: ['Bad phone'] },
    })
  })

  it.each([
    ['429 throttle', httpError(429, { code: 'TOO_MANY_REQUESTS' })],
    ['500', httpError(500, { code: 'SERVER_ERROR' })],
    ['503 with an HTML body', httpError(503, '<html>maintenance</html>')],
    ['network error', new AxiosError('Network Error', 'ERR_NETWORK')],
    ['timeout', new AxiosError('timeout of 15000ms exceeded', 'ECONNABORTED')],
  ])('maps a %s to unrecorded-eligible', async (_label, error) => {
    vi.spyOn(apiClient, 'post').mockRejectedValue(error)
    expect(await rejectionOf(ordersApi.place(body, 'key-12345678'))).toEqual({ kind: 'unrecorded-eligible' })
  })

  it('maps a 409 idempotency conflict to unrecorded-eligible with the conflict flag', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValue(httpError(409, { code: 'IDEMPOTENCY_CONFLICT' }))
    expect(await rejectionOf(ordersApi.place(body, 'key-12345678'))).toEqual({ kind: 'unrecorded-eligible', conflict: true })
  })

  it('rethrows a caller cancellation untouched', async () => {
    const cancel = new axios.CanceledError('canceled')
    vi.spyOn(apiClient, 'post').mockRejectedValue(cancel)
    await expect(ordersApi.place(body, 'key-12345678')).rejects.toBe(cancel)
  })
})

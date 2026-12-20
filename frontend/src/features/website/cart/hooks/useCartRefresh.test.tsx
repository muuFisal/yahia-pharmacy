import { beforeEach, describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import { catalogApi } from '../../catalog/api/catalog.api'
import { product } from '../../catalog/test/fixtures'
import { CART_STORAGE_KEY } from '../state/cartStorage'
import { useCart } from '../state/useCart'
import { useCartRefresh } from './useCartRefresh'

vi.mock('../../catalog/api/catalog.api', () => ({ catalogApi: { getProduct: vi.fn() } }))

interface Probe { cart: ReturnType<typeof useCart>; refresh: ReturnType<typeof useCartRefresh> }
const mount = (): { result: { current: Probe | null }; unmount: () => void } => {
  const result: { current: Probe | null } = { current: null }
  const Harness: React.FC = () => {
    result.current = { cart: useCart(), refresh: useCartRefresh(true) }
    return null
  }
  const { unmount } = renderWithProviders(<Harness />, { language: 'en' })
  return { result, unmount }
}

const seed = (n: number): void => {
  const lines = Array.from({ length: n }, (_, i) => ({
    productId: i + 1, slug: `p-${i + 1}`, name: `N${i + 1}`, imageUrl: null, requiresPrescription: false, quantity: 1, expectedUnitPrice: '80.00',
  }))
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, lines }))
}

const getProduct = vi.mocked(catalogApi.getProduct)
beforeEach(() => {
  getProduct.mockReset()
})

describe('useCartRefresh', () => {
  it('checks all 30 lines with at most 20 requests in flight', async () => {
    seed(30)
    let inFlight = 0
    let peak = 0
    getProduct.mockImplementation(async (slug) => {
      inFlight++
      peak = Math.max(peak, inFlight)
      await new Promise((r) => setTimeout(r, 5))
      inFlight--
      return product({ id: Number(slug.replace('p-', '')), slug, price: slug === 'p-30' ? '99.00' : '80.00' })
    })
    const { result } = mount()
    await waitFor(() => expect(result.current?.cart.lines[29]?.status).toBe('price_changed'))
    expect(getProduct).toHaveBeenCalledTimes(30)
    expect(peak).toBeLessThanOrEqual(20)
    expect(peak).toBeGreaterThan(1)
  })

  it('leaves a line alone on a network error and aborts on unmount', async () => {
    seed(2)
    const signals: AbortSignal[] = []
    getProduct.mockImplementation(async (slug, signal) => {
      if (signal) signals.push(signal)
      if (slug === 'p-1') throw new Error('offline')
      return product({ id: 2, slug, price: '80.00' })
    })
    const { result, unmount } = mount()
    await waitFor(() => expect(result.current?.cart.lines[1]?.status).toBe('ok'))
    expect(result.current?.cart.lines[0]?.status).toBeUndefined()
    unmount()
    expect(signals.every((s) => s.aborted)).toBe(true)
  })
})

import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { ToastProvider } from '../../../../components/ui/Toast/ToastProvider'
import { card } from '../../catalog/test/fixtures'
import { CartProvider } from './CartProvider'
import { CART_STORAGE_KEY } from './cartStorage'
import { useCart } from './useCart'

const wrapper = ({ children }: { children: ReactNode }) => (
  <ToastProvider>
    <CartProvider>{children}</CartProvider>
  </ToastProvider>
)

beforeEach(() => localStorage.clear())

describe('CartProvider', () => {
  it('adds a product with its display snapshot', () => {
    const { result } = renderHook(() => useCart(), { wrapper })
    act(() => result.current.add(card(1, 'Panadol', { image_url: 'https://cdn.test/a.png', requires_prescription: true })))
    expect(result.current.lines).toEqual([
      { productId: 1, slug: 'p-1', name: 'Panadol', imageUrl: 'https://cdn.test/a.png', requiresPrescription: true, quantity: 1, expectedUnitPrice: '80.00' },
    ])
    expect(result.current.count).toBe(1)
  })

  it('merges an existing product by summing quantities and refreshing the expected price', () => {
    const { result } = renderHook(() => useCart(), { wrapper })
    act(() => result.current.add(card(1, 'A'), 2))
    act(() => result.current.add(card(1, 'A', { price: '85.50' }), 3))
    expect(result.current.lines).toHaveLength(1)
    expect(result.current.lines[0].quantity).toBe(5)
    expect(result.current.lines[0].expectedUnitPrice).toBe('85.50')
  })

  it('clamps quantities to 1..99', () => {
    const { result } = renderHook(() => useCart(), { wrapper })
    act(() => result.current.add(card(1, 'A'), 500))
    expect(result.current.lines[0].quantity).toBe(99)
    act(() => result.current.add(card(1, 'A'), 5))
    expect(result.current.lines[0].quantity).toBe(99)
    act(() => result.current.setQuantity(1, 0))
    expect(result.current.lines[0].quantity).toBe(1)
    act(() => result.current.setQuantity(1, 1000))
    expect(result.current.lines[0].quantity).toBe(99)
    act(() => result.current.setQuantity(1, 2.7))
    expect(result.current.lines[0].quantity).toBe(2)
  })

  it('counts units across lines', () => {
    const { result } = renderHook(() => useCart(), { wrapper })
    act(() => result.current.add(card(1, 'A'), 2))
    act(() => result.current.add(card(2, 'B'), 3))
    expect(result.current.count).toBe(5)
  })

  it('removes and clears', () => {
    const { result } = renderHook(() => useCart(), { wrapper })
    act(() => result.current.add(card(1, 'A')))
    act(() => result.current.add(card(2, 'B')))
    act(() => result.current.remove(1))
    expect(result.current.lines.map((l) => l.productId)).toEqual([2])
    act(() => result.current.clear())
    expect(result.current.lines).toEqual([])
    expect(localStorage.getItem(CART_STORAGE_KEY)).toBeNull()
  })

  it('computes an exact cent subtotal (0.10 x 3 + 0.20)', () => {
    const { result } = renderHook(() => useCart(), { wrapper })
    act(() => result.current.add(card(1, 'A', { price: '0.10' }), 3))
    act(() => result.current.add(card(2, 'B', { price: '0.20' })))
    expect(result.current.estimatedSubtotal).toBe('0.50')
    act(() => result.current.add(card(3, 'C', { price: '19.99' }), 3))
    expect(result.current.estimatedSubtotal).toBe('60.47')
  })

  it('persists to storage and restores on mount', () => {
    const first = renderHook(() => useCart(), { wrapper })
    act(() => first.result.current.add(card(1, 'A'), 2))
    first.unmount()
    const second = renderHook(() => useCart(), { wrapper })
    expect(second.result.current.lines[0]).toMatchObject({ productId: 1, quantity: 2 })
  })

  it('syncs from another tab through the storage event', () => {
    const { result } = renderHook(() => useCart(), { wrapper })
    act(() => result.current.add(card(1, 'A')))
    const next = JSON.stringify({
      version: 1,
      lines: [{ productId: 9, slug: 'z', name: 'Z', imageUrl: null, requiresPrescription: false, quantity: 4, expectedUnitPrice: '10.00' }],
    })
    act(() => {
      localStorage.setItem(CART_STORAGE_KEY, next)
      window.dispatchEvent(new StorageEvent('storage', { key: CART_STORAGE_KEY, newValue: next }))
    })
    expect(result.current.lines.map((l) => l.productId)).toEqual([9])
    act(() => {
      localStorage.removeItem(CART_STORAGE_KEY)
      window.dispatchEvent(new StorageEvent('storage', { key: CART_STORAGE_KEY, newValue: null }))
    })
    expect(result.current.lines).toEqual([])
  })

  it('ignores storage events for other keys', () => {
    const { result } = renderHook(() => useCart(), { wrapper })
    act(() => result.current.add(card(1, 'A')))
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'language', newValue: 'en' }))
    })
    expect(result.current.lines).toHaveLength(1)
  })

  it('does not add a 51st distinct product', () => {
    const { result } = renderHook(() => useCart(), { wrapper })
    act(() => {
      for (let i = 1; i <= 51; i++) result.current.add(card(i, `P${i}`))
    })
    expect(result.current.lines).toHaveLength(50)
    act(() => result.current.add(card(1, 'P1')))
    expect(result.current.lines[0].quantity).toBe(2)
  })

  describe('server diff', () => {
    const seed = () => {
      const hook = renderHook(() => useCart(), { wrapper })
      act(() => {
        hook.result.current.add(card(1, 'A'))
        hook.result.current.add(card(2, 'B'))
        hook.result.current.add(card(3, 'C'))
      })
      return hook
    }

    it('marks lines without touching the expected price', () => {
      const { result } = seed()
      act(() =>
        result.current.applyServerDiff({
          priceChanged: [{ productId: 1, unitPrice: '95.00' }],
          unavailable: [{ productId: 2, reason: 'out_of_stock' }],
        }),
      )
      const [a, b, c] = result.current.lines
      expect(a).toMatchObject({ status: 'price_changed', currentUnitPrice: '95.00', expectedUnitPrice: '80.00' })
      expect(b).toMatchObject({ status: 'unavailable', unavailableReason: 'out_of_stock' })
      expect(c.status).toBe('ok')
    })

    it('acceptCurrentPrices adopts the new price and clears the status', () => {
      const { result } = seed()
      act(() => result.current.applyServerDiff({ priceChanged: [{ productId: 1, unitPrice: '95.00' }], unavailable: [] }))
      act(() => result.current.acceptCurrentPrices())
      expect(result.current.lines[0]).toMatchObject({ expectedUnitPrice: '95.00' })
      expect(result.current.lines[0].status).toBeUndefined()
      expect(result.current.lines[0].currentUnitPrice).toBeUndefined()
      expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '{}').lines[0].expectedUnitPrice).toBe('95.00')
    })

    it('removeUnavailable drops only unavailable lines', () => {
      const { result } = seed()
      act(() => result.current.applyServerDiff({ priceChanged: [], unavailable: [{ productId: 2, reason: 'hidden' }] }))
      act(() => result.current.removeUnavailable())
      expect(result.current.lines.map((l) => l.productId)).toEqual([1, 3])
    })

    it('excludes unavailable lines from the estimated subtotal', () => {
      const { result } = seed()
      act(() => result.current.applyServerDiff({ priceChanged: [], unavailable: [{ productId: 2, reason: 'hidden' }] }))
      expect(result.current.estimatedSubtotal).toBe('160.00')
    })

    it('clears stale marks for checked lines that are no longer different', () => {
      const { result } = seed()
      act(() => result.current.applyServerDiff({ priceChanged: [{ productId: 1, unitPrice: '95.00' }], unavailable: [] }))
      act(() => result.current.applyServerDiff({ priceChanged: [], unavailable: [] }, [1]))
      expect(result.current.lines[0].status).toBe('ok')
    })

    it('ignores diff entries for products not in the cart', () => {
      const { result } = seed()
      act(() => result.current.applyServerDiff({ priceChanged: [{ productId: 99, unitPrice: '1.00' }], unavailable: [] }))
      expect(result.current.lines).toHaveLength(3)
    })
  })
})

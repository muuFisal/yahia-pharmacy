import { beforeEach, describe, expect, it } from 'vitest'
import { CART_STORAGE_KEY, loadCart, saveCart } from './cartStorage'
import type { CartLine } from './cart.types'

const line = (over: Partial<CartLine> = {}): CartLine => ({
  productId: 7, slug: 'panadol', name: 'Panadol', imageUrl: null, requiresPrescription: false,
  quantity: 2, expectedUnitPrice: '80.00', ...over,
})

beforeEach(() => localStorage.clear())

describe('cartStorage', () => {
  it('round-trips lines and strips transient status fields', () => {
    saveCart([line({ status: 'price_changed', currentUnitPrice: '90.00' }), line({ productId: 8, slug: 'b' })])
    const loaded = loadCart()
    expect(loaded).toHaveLength(2)
    expect(loaded[0]).toEqual(line())
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '{}').version).toBe(1)
  })

  it('returns an empty cart for malformed JSON', () => {
    localStorage.setItem(CART_STORAGE_KEY, '{not json')
    expect(loadCart()).toEqual([])
  })

  it('returns an empty cart for a wrong version', () => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 2, lines: [line()] }))
    expect(loadCart()).toEqual([])
  })

  it.each([
    ['a bad quantity', { quantity: 0 }],
    ['a quantity above 99', { quantity: 100 }],
    ['a fractional quantity', { quantity: 1.5 }],
    ['a non-money price', { expectedUnitPrice: 'free' }],
    ['a non-integer product id', { productId: 1.2 }],
    ['a non-string name', { name: 42 }],
  ])('returns an empty cart when a line has %s', (_label, over) => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, lines: [line(), { ...line({ productId: 9 }), ...over }] }))
    expect(loadCart()).toEqual([])
  })

  it('returns an empty cart for duplicate product ids', () => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, lines: [line(), line()] }))
    expect(loadCart()).toEqual([])
  })

  it('returns an empty cart when there are more than 50 lines', () => {
    const lines = Array.from({ length: 51 }, (_, i) => line({ productId: i + 1, slug: `p-${i}` }))
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, lines }))
    expect(loadCart()).toEqual([])
  })

  it('accepts exactly 50 lines', () => {
    const lines = Array.from({ length: 50 }, (_, i) => line({ productId: i + 1, slug: `p-${i}` }))
    saveCart(lines)
    expect(loadCart()).toHaveLength(50)
  })

  it('removes the key when the cart is empty', () => {
    saveCart([line()])
    saveCart([])
    expect(localStorage.getItem(CART_STORAGE_KEY)).toBeNull()
  })
})

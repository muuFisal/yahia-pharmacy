import { describe, expect, it } from 'vitest'
import { parseLastOrder } from './lastOrder'
import { placedOrder } from '../test/orderFixtures'

describe('parseLastOrder', () => {
  it('accepts a well-formed order with a wa.me link or none', () => {
    expect(parseLastOrder({ order: placedOrder(), waUrl: 'https://wa.me/201099999999?text=x' })?.order.number).toBe('YP-000123')
    expect(parseLastOrder({ order: placedOrder(), waUrl: null })?.waUrl).toBeNull()
    expect(parseLastOrder({ order: placedOrder() })?.waUrl).toBeNull()
  })

  it('rejects a foreign or malformed WhatsApp link', () => {
    expect(parseLastOrder({ order: placedOrder(), waUrl: 'https://evil.example/x' })).toBeNull()
    expect(parseLastOrder({ order: placedOrder(), waUrl: 'javascript:alert(1)' })).toBeNull()
    expect(parseLastOrder({ order: placedOrder(), waUrl: 5 })).toBeNull()
  })

  it('rejects a broken nested shape', () => {
    const base = placedOrder()
    expect(parseLastOrder(null)).toBeNull()
    expect(parseLastOrder({ order: { ...base, customer: null }, waUrl: null })).toBeNull()
    expect(parseLastOrder({ order: { ...base, customer: { name: 'a', phone: 1, address: 'b' } }, waUrl: null })).toBeNull()
    expect(parseLastOrder({ order: { ...base, total: 139.98 }, waUrl: null })).toBeNull()
    expect(parseLastOrder({ order: { ...base, lines: [{ name_display: 'x' }] }, waUrl: null })).toBeNull()
    expect(parseLastOrder({ order: { ...base, lines: 'nope' }, waUrl: null })).toBeNull()
  })
})

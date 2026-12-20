import type { PlacedOrder } from '../api/orders.types'

export const placedOrder = (over: Partial<PlacedOrder> = {}): PlacedOrder => ({
  number: 'YP-000123',
  created_at: '2026-12-21T10:00:00+00:00',
  customer: { name: 'Mona Ali', phone: '+201012345678', address: '12 Nile St, Cairo' },
  notes: null,
  lines: [
    { product_id: 1, name_display: 'Panadol', unit_price: '19.99', quantity: 2, line_total: '39.98', requires_prescription: false },
    { product_id: 2, name_display: 'Augmentin', unit_price: '80.00', quantity: 1, line_total: '80.00', requires_prescription: true },
  ],
  subtotal: '119.98',
  delivery_fee: '20.00',
  total: '139.98',
  currency_label_display: 'EGP',
  orders_whatsapp_phone: '+201099999999',
  ...over,
})

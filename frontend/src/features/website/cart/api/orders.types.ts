/** Body of `POST /v1/storefront/orders`. Prices are never sent as a price to pay: `expected_unit_price` is only compared. */
export interface PlaceOrderBody {
  name: string
  phone: string
  address: string
  notes?: string
  items: { product_id: number; quantity: number; expected_unit_price: string }[]
}

export interface PlacedOrderLine {
  product_id: number
  name_display: string
  unit_price: string
  quantity: number
  line_total: string
  requires_prescription: boolean
}

/** `PlacedOrderResource`: money as strings, everything the success page and the WhatsApp message need. */
export interface PlacedOrder {
  number: string
  created_at: string | null
  customer: { name: string; phone: string; address: string }
  notes: string | null
  lines: PlacedOrderLine[]
  subtotal: string
  delivery_fee: string
  total: string
  currency_label_display: string
  orders_whatsapp_phone: string | null
}

/** Why an order was refused. Only `unrecorded-eligible` means "we cannot tell whether it was recorded". */
export type OrderRejection =
  | { kind: 'price-changed'; message: string; lines: { productId: number; expectedUnitPrice: string; unitPrice: string }[] }
  | { kind: 'unavailable'; message: string; lines: { productId: number; reason: 'hidden' | 'out_of_stock' }[] }
  | { kind: 'orders-disabled'; message: string }
  | { kind: 'below-minimum'; message: string; minimum: string; subtotal: string }
  | { kind: 'validation'; message: string; fields: Record<string, string[]> }
  /** `conflict`: a 409 idempotency conflict, so the next attempt needs a fresh key. */
  | { kind: 'unrecorded-eligible'; conflict?: boolean }

export type { CustomerDetails } from '@/lib/orders/customerValidation'

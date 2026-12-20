export type CartLineStatus = 'ok' | 'price_changed' | 'unavailable'

export type UnavailableReason = 'hidden' | 'out_of_stock'

/** One cart line. Money is always a string ("80.00"); the price here is what the visitor saw, never the billed price. */
export interface CartLine {
  productId: number
  slug: string
  name: string
  imageUrl: string | null
  requiresPrescription: boolean
  quantity: number
  expectedUnitPrice: string
  status?: CartLineStatus
  /** Only set while `status === 'price_changed'`. */
  currentUnitPrice?: string
  /** Only set while `status === 'unavailable'`. */
  unavailableReason?: UnavailableReason
}

/** What the server (or the refresh) says is different from the cart. Built from the refresh and from API rejections. */
export interface CartDiff {
  priceChanged: { productId: number; unitPrice: string }[]
  unavailable: { productId: number; reason: UnavailableReason }[]
}

export const MIN_QUANTITY = 1
export const MAX_QUANTITY = 99
export const MAX_CART_LINES = 50

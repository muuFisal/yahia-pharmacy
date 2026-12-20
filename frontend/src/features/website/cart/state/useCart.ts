import { createContext, useContext } from 'react'
import type { StorefrontProductCard } from '../../catalog/api/catalog.types'
import type { CartDiff, CartLine } from './cart.types'

export interface CartApi {
  lines: CartLine[]
  /** Total units across all lines (what the navbar badge shows). */
  count: number
  /** Returns false when nothing was added (invalid price or the 50-line limit). */
  add: (card: StorefrontProductCard, qty?: number) => boolean
  setQuantity: (productId: number, qty: number) => void
  remove: (productId: number) => void
  clear: () => void
  /**
   * Marks lines from a server or refresh diff. Sets `status` / `currentUnitPrice` and never touches `expectedUnitPrice`.
   * `checkedIds` limits which unmentioned lines are reset to `ok` (default: every line).
   */
  applyServerDiff: (diff: CartDiff, checkedIds?: number[]) => void
  /** "Update prices": adopts the current price on `price_changed` lines and clears their status. */
  acceptCurrentPrices: () => void
  removeUnavailable: () => void
  /** Cent-exact sum of expected prices x quantity, excluding unavailable lines. */
  estimatedSubtotal: string
}

export const CartContext = createContext<CartApi | undefined>(undefined)

export function useCart(): CartApi {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart must be used within CartProvider')
  return context
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/hooks/useToast'
import { addCents, formatCents, multiplyCents, parseCents } from '@/lib/money/cents'
import type { StorefrontProductCard } from '../../catalog/api/catalog.types'
import { MAX_CART_LINES, MAX_QUANTITY, MIN_QUANTITY, type CartDiff, type CartLine } from './cart.types'
import { CART_STORAGE_KEY, loadCart, saveCart } from './cartStorage'
import { CartContext, type CartApi } from './useCart'

const clampQuantity = (qty: number): number => {
  const whole = Number.isFinite(qty) ? Math.trunc(qty) : MIN_QUANTITY
  return Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, whole))
}

const stripStatus = (line: CartLine): CartLine => {
  const { productId, slug, name, imageUrl, requiresPrescription, quantity, expectedUnitPrice } = line
  return { productId, slug, name, imageUrl, requiresPrescription, quantity, expectedUnitPrice }
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation('cart')
  const { showToast } = useToast()
  const [lines, setLines] = useState<CartLine[]>(loadCart)
  // The ref is the source of truth between renders so several mutations in one tick compose.
  const linesRef = useRef<CartLine[]>(lines)

  const commit = useCallback((compute: (prev: CartLine[]) => CartLine[], persist = true): void => {
    const next = compute(linesRef.current)
    linesRef.current = next
    setLines(next)
    if (persist) saveCart(next)
  }, [])

  // Another tab changed the cart: adopt it, keeping in-memory statuses of lines that still match.
  useEffect(() => {
    const onStorage = (event: StorageEvent): void => {
      if (event.key !== null && event.key !== CART_STORAGE_KEY) return
      const incoming = loadCart()
      commit((prev) => incoming.map((line) => {
        const old = prev.find((p) => p.productId === line.productId)
        return old && old.expectedUnitPrice === line.expectedUnitPrice ? { ...old, ...line } : line
      }), false)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [commit])

  const add = useCallback((card: StorefrontProductCard, qty = 1): boolean => {
    if (parseCents(card.price) === null) return false
    const existing = linesRef.current.find((l) => l.productId === card.id)
    if (!existing && linesRef.current.length >= MAX_CART_LINES) {
      showToast(t('limitReached', { count: MAX_CART_LINES }), 'warning')
      return false
    }
    commit((prev) => {
      if (existing) {
        return prev.map((l) =>
          l.productId === card.id
            ? { ...stripStatus(l), quantity: clampQuantity(l.quantity + clampQuantity(qty)), expectedUnitPrice: card.price }
            : l,
        )
      }
      return [
        ...prev,
        {
          productId: card.id,
          slug: card.slug,
          name: card.name_display,
          imageUrl: card.image_url,
          requiresPrescription: card.requires_prescription,
          quantity: clampQuantity(qty),
          expectedUnitPrice: card.price,
        },
      ]
    })
    return true
  }, [commit, showToast, t])

  const setQuantity = useCallback((productId: number, qty: number): void => {
    commit((prev) => prev.map((l) => (l.productId === productId ? { ...l, quantity: clampQuantity(qty) } : l)))
  }, [commit])

  const remove = useCallback((productId: number): void => {
    commit((prev) => prev.filter((l) => l.productId !== productId))
  }, [commit])

  const clear = useCallback((): void => commit(() => []), [commit])

  const applyServerDiff = useCallback((diff: CartDiff, checkedIds?: number[]): void => {
    const changed = new Map(diff.priceChanged.map((c) => [c.productId, c.unitPrice]))
    const unavailable = new Map(diff.unavailable.map((u) => [u.productId, u.reason]))
    const scope = checkedIds ? new Set(checkedIds) : null
    commit((prev) => prev.map((line) => {
      const reason = unavailable.get(line.productId)
      if (reason) return { ...stripStatus(line), status: 'unavailable', unavailableReason: reason }
      const price = changed.get(line.productId)
      if (price !== undefined && price !== line.expectedUnitPrice) {
        return { ...stripStatus(line), status: 'price_changed', currentUnitPrice: price }
      }
      if (scope && !scope.has(line.productId)) return line
      return { ...stripStatus(line), status: 'ok' }
    }), false)
  }, [commit])

  const acceptCurrentPrices = useCallback((): void => {
    commit((prev) => prev.map((line) =>
      line.status === 'price_changed' && line.currentUnitPrice !== undefined
        ? { ...stripStatus(line), expectedUnitPrice: line.currentUnitPrice }
        : line,
    ))
  }, [commit])

  const removeUnavailable = useCallback((): void => {
    commit((prev) => prev.filter((l) => l.status !== 'unavailable'))
  }, [commit])

  const value = useMemo<CartApi>(() => {
    const count = lines.reduce((sum, l) => sum + l.quantity, 0)
    const cents = lines
      .filter((l) => l.status !== 'unavailable')
      .reduce((sum, l) => addCents(sum, multiplyCents(parseCents(l.expectedUnitPrice) ?? 0, l.quantity)), 0)
    return {
      lines, count, add, setQuantity, remove, clear, applyServerDiff, acceptCurrentPrices, removeUnavailable,
      estimatedSubtotal: formatCents(cents),
    }
  }, [lines, add, setQuantity, remove, clear, applyServerDiff, acceptCurrentPrices, removeUnavailable])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export default CartProvider

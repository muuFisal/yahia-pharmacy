import { useEffect, useRef, useState } from 'react'
import { catalogApi } from '../../catalog/api/catalog.api'
import { useCatalogDisplay } from '@/hooks/useCatalogDisplay'
import type { CartDiff, CartLine } from '../state/cart.types'
import { useCart } from '../state/useCart'

/** At most this many product reads are in flight at once; every line (up to 50) is still refreshed. */
export const REFRESH_CONCURRENCY = 20

type Outcome =
  | { kind: 'same'; productId: number }
  | { kind: 'price'; productId: number; unitPrice: string }
  | { kind: 'unavailable'; productId: number; reason: 'hidden' | 'out_of_stock' }
  | { kind: 'error'; productId: number }

const isNotFound = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { status?: unknown }).status === 404

async function check(line: CartLine, signal: AbortSignal, language: string): Promise<Outcome> {
  try {
    const current = await catalogApi.getProduct(line.slug, signal, language)
    if (!current.in_stock) return { kind: 'unavailable', productId: line.productId, reason: 'out_of_stock' }
    if (current.price !== line.expectedUnitPrice) return { kind: 'price', productId: line.productId, unitPrice: current.price }
    return { kind: 'same', productId: line.productId }
  } catch (error) {
    if (isNotFound(error)) return { kind: 'unavailable', productId: line.productId, reason: 'hidden' }
    // Network trouble says nothing about the product: leave its current mark alone.
    return { kind: 'error', productId: line.productId }
  }
}

/** Runs `task` over `items` with at most `limit` in flight; stops starting new work once aborted. */
async function pool<T, R>(items: T[], limit: number, signal: AbortSignal, task: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = []
  let next = 0
  const worker = async (): Promise<void> => {
    while (next < items.length && !signal.aborted) {
      const index = next++
      results[index] = await task(items[index])
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results.filter((r) => r !== undefined)
}

/**
 * While `active` (drawer or cart page open) re-reads each line's product in parallel and marks price changes
 * and unavailability. It never changes the expected price: the visitor confirms with "Update prices".
 */
export function useCartRefresh(active: boolean): { refreshing: boolean } {
  const { lines, applyServerDiff } = useCart()
  const { locale } = useCatalogDisplay()
  const [refreshing, setRefreshing] = useState(false)
  const linesRef = useRef(lines)
  const applyRef = useRef(applyServerDiff)
  useEffect(() => {
    linesRef.current = lines
    applyRef.current = applyServerDiff
  })

  useEffect(() => {
    if (!active) return
    const targets = linesRef.current
    if (targets.length === 0) return
    const controller = new AbortController()
    let live = true
    setRefreshing(true)
    void pool(targets, REFRESH_CONCURRENCY, controller.signal, (line) => check(line, controller.signal, locale)).then((outcomes) => {
      if (!live) return
      const diff: CartDiff = { priceChanged: [], unavailable: [] }
      for (const outcome of outcomes) {
        if (outcome.kind === 'price') diff.priceChanged.push({ productId: outcome.productId, unitPrice: outcome.unitPrice })
        else if (outcome.kind === 'unavailable') diff.unavailable.push({ productId: outcome.productId, reason: outcome.reason })
      }
      applyRef.current(diff, outcomes.filter((o) => o.kind !== 'error').map((o) => o.productId))
      setRefreshing(false)
    })
    return () => {
      live = false
      controller.abort()
      setRefreshing(false)
    }
  }, [active, locale])

  return { refreshing }
}

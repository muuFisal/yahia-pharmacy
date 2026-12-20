import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { catalogApi } from '../api/catalog.api'
import type { ProductListQuery, StorefrontProductCard } from '../api/catalog.types'

export type ProductListStatus = 'loading' | 'ready' | 'error'

export interface ProductListState {
  items: StorefrontProductCard[]
  total: number
  status: ProductListStatus
  hasMore: boolean
  /** A "load more" request is in flight. */
  loadingMore: boolean
  /** The last "load more" request failed (the loaded items stay). */
  loadMoreFailed: boolean
  loadMore: () => void
  /** Retries the failed first page, or the failed "load more". */
  retry: () => void
}

interface Settled {
  key: string
  items: StorefrontProductCard[]
  total: number
  page: number
  lastPage: number
  failed: boolean
  more: 'idle' | 'loading' | 'failed'
}

const EMPTY = { items: [] as StorefrontProductCard[], total: 0 }

/**
 * Server-driven product list with "load more". Any change of a non-page filter (or the language, or a
 * retry) aborts the in-flight requests and restarts at page 1, so a stale response never lands. The
 * `page` in the query is ignored here: a fresh load always starts at page 1 and load more walks forward.
 */
export function useProductList(query: ProductListQuery): ProductListState {
  const { i18n } = useTranslation()
  const language = i18n.language
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<Settled | null>(null)
  const controllerRef = useRef<AbortController | null>(null)

  const filterKey = JSON.stringify([{ ...query, page: 1 }, language, attempt])
  // The key fully describes the filters, so the effect only restarts when it changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const baseQuery = useMemo(() => query, [filterKey])

  useEffect(() => {
    const controller = new AbortController()
    controllerRef.current = controller
    catalogApi
      .listProducts({ ...baseQuery, page: 1 }, controller.signal, language)
      .then((result) => {
        if (controller.signal.aborted) return
        setSettled({
          key: filterKey,
          items: result.items,
          total: result.pagination.total,
          page: result.pagination.current_page,
          lastPage: result.pagination.last_page,
          failed: false,
          more: 'idle',
        })
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setSettled({ key: filterKey, ...EMPTY, page: 1, lastPage: 1, failed: true, more: 'idle' })
      })
    return () => controller.abort()
  }, [baseQuery, filterKey, language])

  const current = settled && settled.key === filterKey ? settled : null

  const loadMore = useCallback(() => {
    const controller = controllerRef.current
    if (!current || current.failed || current.more === 'loading' || current.page >= current.lastPage || !controller) return
    const { signal } = controller
    setSettled({ ...current, more: 'loading' })
    catalogApi
      .listProducts({ ...baseQuery, page: current.page + 1 }, signal, language)
      .then((result) => {
        if (signal.aborted) return
        setSettled((latest) => {
          if (!latest || latest.key !== filterKey) return latest
          const known = new Set(latest.items.map((item) => item.id))
          return {
            ...latest,
            items: [...latest.items, ...result.items.filter((item) => !known.has(item.id))],
            total: result.pagination.total,
            page: result.pagination.current_page,
            lastPage: result.pagination.last_page,
            more: 'idle',
          }
        })
      })
      .catch(() => {
        if (signal.aborted) return
        setSettled((latest) => (latest && latest.key === filterKey ? { ...latest, more: 'failed' } : latest))
      })
  }, [current, baseQuery, filterKey, language])

  const retry = useCallback(() => {
    if (current && !current.failed) loadMore()
    else setAttempt((n) => n + 1)
  }, [current, loadMore])

  if (!current) return { ...EMPTY, status: 'loading', hasMore: false, loadingMore: false, loadMoreFailed: false, loadMore, retry }
  return {
    items: current.items,
    total: current.total,
    status: current.failed ? 'error' : 'ready',
    hasMore: current.page < current.lastPage,
    loadingMore: current.more === 'loading',
    loadMoreFailed: current.more === 'failed',
    loadMore,
    retry,
  }
}

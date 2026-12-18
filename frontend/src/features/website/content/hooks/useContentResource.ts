import { useCallback, useEffect, useState } from 'react'
import { toApiError, type ApiError } from '@/lib/api/errors'

export type ContentResource<T> =
  | { status: 'loading' }
  | { status: 'error'; error: ApiError; retry: () => void }
  | { status: 'ready'; data: T }

type Settled<T> = { load: (signal: AbortSignal) => Promise<T>; attempt: number } & (
  | { ok: true; data: T }
  | { ok: false; error: ApiError }
)

/**
 * Loads one storefront resource. `load` must be referentially stable (wrap it in useCallback);
 * a new `load` or a retry restarts the request and a stale response is never shown.
 */
export function useContentResource<T>(load: (signal: AbortSignal) => Promise<T>): ContentResource<T> {
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<Settled<T> | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    // Starting the chain in a microtask keeps a synchronously throwing `load` inside the catch below.
    Promise.resolve()
      .then(() => load(controller.signal))
      .then((data) => {
        if (!controller.signal.aborted) setSettled({ load, attempt, ok: true, data })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setSettled({ load, attempt, ok: false, error: toApiError(error) })
      })
    return () => controller.abort()
  }, [load, attempt])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  if (!settled || settled.load !== load || settled.attempt !== attempt) return { status: 'loading' }
  if (!settled.ok) return { status: 'error', error: settled.error, retry }
  return { status: 'ready', data: settled.data }
}

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RecordStatus } from '@/components/ui/StatusTabSwitcher/StatusTabSwitcher';
import { toApiError, type ApiError } from '@/lib/api/errors';
import type { PagedResult, Pagination } from '@/types/api';

export type ListQuery<F extends object> = F & { page: number; status: RecordStatus };

const EMPTY_PAGINATION: Pagination = { total: 0, per_page: 15, current_page: 1, last_page: 1 };

interface Settled<T> {
  /** Identifies the request this outcome belongs to; a mismatch means a newer request is in flight. */
  requestId: string;
  items: T[];
  pagination: Pagination;
  error: ApiError | null;
}

/**
 * Server-driven list state: the active/trashed scope, the page and the caller's filters.
 * Changing the scope or any filter returns to page 1; stale responses are discarded.
 */
export function useRecordList<T, F extends object>(
  fetchPage: (query: ListQuery<F>) => Promise<PagedResult<T>>,
  filters: F,
  enabled = true,
) {
  const [status, setStatus] = useState<RecordStatus>('active');
  const [pageState, setPageState] = useState({ key: '', page: 1 });
  const [reloadTick, setReloadTick] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const fetchRef = useRef(fetchPage);
  useEffect(() => {
    fetchRef.current = fetchPage;
  });

  const key = JSON.stringify([status, filters]);
  const page = pageState.key === key ? pageState.page : 1;
  const requestId = `${key}|${page}|${reloadTick}`;

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    fetchRef
      .current({ ...filters, status, page } as ListQuery<F>)
      .then((result) => {
        if (!alive) return;
        if (result.items.length === 0 && page > 1) {
          setPageState({ key, page: page - 1 }); // the last row of this page was removed
          return;
        }
        setSettled({ requestId, items: result.items, pagination: result.pagination, error: null });
      })
      .catch((e: unknown) => {
        if (alive) setSettled({ requestId, items: [], pagination: EMPTY_PAGINATION, error: toApiError(e) });
      });
    return () => {
      alive = false;
    };
    // `requestId` covers status, filters, page and reloads; the fetcher is read through a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId, enabled]);

  const setPage = useCallback((next: number) => setPageState({ key, page: next }), [key]);
  const reload = useCallback(() => setReloadTick((n) => n + 1), []);
  const current = settled?.requestId === requestId ? settled : null;

  return {
    items: (current ?? settled)?.items ?? [],
    pagination: (current ?? settled)?.pagination ?? EMPTY_PAGINATION,
    isLoading: enabled && current === null,
    error: current?.error ?? null,
    status,
    setStatus,
    page,
    setPage,
    reload,
  };
}

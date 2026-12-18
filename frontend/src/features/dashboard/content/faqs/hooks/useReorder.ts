import { useCallback, useRef, useState } from 'react';
import { toApiError } from '@/lib/api/errors';
import { useToast } from '@/hooks/useToast';

interface Options {
  save: (ids: number[]) => Promise<unknown>;
  failedMessage: string;
}

/**
 * Optimistic up/down reordering of a fully loaded list: the new order shows at once, is sent as the
 * complete id list, and rolls back (with an error toast carrying the server message) when the save fails.
 */
export function useReorder<T extends { id: number }>(items: T[], { save, failedMessage }: Options) {
  const { showToast } = useToast();
  const [local, setLocal] = useState<{ source: T[]; rows: T[] } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const busy = useRef(false);
  // A reload hands back a new `items` array, which discards the optimistic copy.
  const rows = local && local.source === items ? local.rows : items;

  const move = useCallback(
    async (index: number, offset: -1 | 1) => {
      const target = index + offset;
      if (busy.current || target < 0 || target >= rows.length) return;
      const next = [...rows];
      [next[index], next[target]] = [next[target], next[index]];
      busy.current = true;
      setIsSaving(true);
      setLocal({ source: items, rows: next });
      try {
        await save(next.map((row) => row.id));
      } catch (e) {
        setLocal(null);
        const message = toApiError(e).message;
        showToast(message || failedMessage, 'error');
      } finally {
        busy.current = false;
        setIsSaving(false);
      }
    },
    [rows, items, save, failedMessage, showToast],
  );

  return { rows, move, isSaving };
}

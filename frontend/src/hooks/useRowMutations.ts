import { useCallback, useRef, useState } from 'react';
import { toApiError } from '@/lib/api/errors';
import { useToast } from './useToast';

export type RowAction = 'delete' | 'force' | 'restore' | 'resend';

/** Destructive actions wait for the confirmation dialog; the rest run immediately. */
const NEEDS_CONFIRMATION: readonly RowAction[] = ['delete', 'force'];

interface Options<T> {
  run: (action: RowAction, row: T) => Promise<unknown>;
  /** Localized success toast per action. */
  messages: Partial<Record<RowAction, string>>;
  onDone: () => void;
}

/** Row-level actions of a list: confirmation state, in-flight guard, toasts (server messages are localized). */
export function useRowMutations<T>({ run, messages, onDone }: Options<T>) {
  const { showToast } = useToast();
  const [pending, setPending] = useState<{ action: RowAction; row: T } | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const busyRef = useRef(false);

  const execute = useCallback(
    async (action: RowAction, row: T) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setIsBusy(true);
      try {
        await run(action, row);
        const message = messages[action];
        if (message) showToast(message, 'success');
        onDone();
      } catch (e) {
        showToast(toApiError(e).message, 'error');
      } finally {
        busyRef.current = false;
        setIsBusy(false);
        setPending(null);
      }
    },
    [run, messages, onDone, showToast],
  );

  const request = useCallback(
    (action: RowAction, row: T) => {
      if (NEEDS_CONFIRMATION.includes(action)) setPending({ action, row });
      else void execute(action, row);
    },
    [execute],
  );

  const confirm = useCallback(() => {
    if (pending) void execute(pending.action, pending.row);
  }, [pending, execute]);

  const cancel = useCallback(() => setPending(null), []);

  return { pending, isBusy, request, confirm, cancel };
}

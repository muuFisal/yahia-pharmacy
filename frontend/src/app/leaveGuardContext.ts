import { createContext, useCallback, useContext, useEffect, useRef } from 'react';

/**
 * In-app "unsaved changes" guard (data router `useBlocker`).
 *
 * One blocker per router is all React Router supports, so ONE provider (the dashboard layout) owns it and every
 * form registers a getter that says whether it is dirty right now. The getter is read at navigation time, so a
 * form can drop out synchronously (e.g. just before its own post-save redirect) without waiting for a render.
 * Without a provider (guest pages, isolated tests) registration is a no-op and `beforeunload` stays the only guard.
 */
export type DirtyGetter = () => boolean;

export interface LeaveGuardRegistry {
  register: (getter: DirtyGetter) => () => void;
  /**
   * Asks the same "discard unsaved changes?" question BEFORE an action that will leave the page for `target`
   * (e.g. logout, which revokes the session first and then redirects to the login page). Resolves true at once
   * when nothing is dirty; when it resolves true the next navigation to `target` (pathname) is let through
   * without a second prompt. Any other navigation in between (while the action is still in flight) still asks.
   */
  confirmLeave: (target: string) => Promise<boolean>;
}

export const LeaveGuardContext = createContext<LeaveGuardRegistry | null>(null);

/**
 * Registers a form with the nearest guard while mounted. `isDirty` is read when a navigation starts; return
 * false from it (e.g. through a ref) to let a navigation through.
 */
export function useLeaveGuard(isDirty: DirtyGetter): void {
  const registry = useContext(LeaveGuardContext);
  const latest = useRef(isDirty);
  useEffect(() => {
    latest.current = isDirty;
  }, [isDirty]);
  useEffect(() => {
    if (!registry) return undefined;
    return registry.register(() => latest.current());
  }, [registry]);
}

/** `confirmLeave` of the nearest guard; without one (guest pages, isolated tests) leaving is always allowed. */
export function useConfirmLeave(): (target: string) => Promise<boolean> {
  const registry = useContext(LeaveGuardContext);
  return useCallback(
    (target: string) => (registry ? registry.confirmLeave(target) : Promise.resolve(true)),
    [registry],
  );
}

/**
 * The full unsaved-changes guard for a form that tracks its own dirty state: `beforeunload` (reload / tab close)
 * plus the in-app leave guard. Returns `release()`: call it synchronously right before the form's own navigation
 * after a successful save (the new clean state is not rendered yet at that moment).
 */
export function useUnsavedChangesGuard(isDirty: boolean, enabled = true): { release: () => void } {
  const guardRef = useRef(false);
  useEffect(() => {
    guardRef.current = isDirty && enabled;
  }, [isDirty, enabled]);
  useLeaveGuard(useCallback(() => guardRef.current, []));

  useEffect(() => {
    if (!isDirty || !enabled) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty, enabled]);

  const release = useCallback(() => {
    guardRef.current = false;
  }, []);
  return { release };
}

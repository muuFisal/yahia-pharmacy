import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toApiError, type ApiError } from '@/lib/api/errors';
import { useUnsavedChangesGuard } from '@/app/leaveGuardContext';
import { isSameValue } from '@/lib/sameValue';
import { useToast } from './useToast';

export interface UseFormPageOptions<T> {
  initial: T;
  load?: () => Promise<T>;
  /** Guard unsaved edits (tab close / reload and in-app navigation) while dirty. Disable for guest/auth forms. Default true. */
  warnOnLeave?: boolean;
}

/**
 * Form page state: load, dirty tracking, submit with toast + redirect, API errors.
 *
 * Unsaved-changes guard: `beforeunload` for reload / tab close, plus the dashboard's data-router leave guard
 * (`LeaveGuardProvider`, one `useBlocker` for the whole router) for in-app links, back/forward and redirects.
 */
export function useFormPage<T extends object>({ initial, load, warnOnLeave = true }: UseFormPageOptions<T>) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [baseline, setBaseline] = useState<T>(initial);
  const [values, setValues] = useState<T>(initial);
  const [isLoading, setIsLoading] = useState(Boolean(load));
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [submitError, setSubmitError] = useState<ApiError | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  // The latest values, read after an awaited save (the submit closure only sees the values it was created with).
  const valuesRef = useRef(values);
  useEffect(() => {
    valuesRef.current = values;
  }, [values]);

  useEffect(() => {
    if (!load) return;
    let alive = true;
    load()
      .then((data) => {
        if (!alive) return;
        setBaseline(data);
        setValues(data);
      })
      .catch((e: unknown) => alive && setLoadError(toApiError(e)))
      .finally(() => alive && setIsLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount
  }, []);

  const isDirty = useMemo(() => !isSameValue(values, baseline), [values, baseline]);

  // beforeunload + the in-app leave guard; released synchronously before our own post-save redirect.
  const { release } = useUnsavedChangesGuard(isDirty, warnOnLeave);

  const setValue = useCallback(<K extends keyof T>(key: K, value: T[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const submit = useCallback(
    async <R,>(action: (v: T) => Promise<R>, successMessage: string, redirectTo?: string | ((result: R) => string)) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setIsSubmitting(true);
      setSubmitError(null);
      try {
        const submitted = values;
        const result = await action(submitted);
        setBaseline(submitted);
        // Release the guard only when leaving now, or when nothing was edited while the save was in flight: those
        // later edits are not in the saved payload, so the form stays dirty and must stay guarded (`isDirty` keeps
        // its value across the save, so the guard's effect would not re-arm it).
        if (redirectTo || isSameValue(valuesRef.current, submitted)) release();
        showToast(successMessage, 'success');
        if (redirectTo) navigate(typeof redirectTo === 'function' ? redirectTo(result) : redirectTo);
      } catch (e) {
        setSubmitError(toApiError(e));
      } finally {
        submittingRef.current = false;
        setIsSubmitting(false);
      }
    },
    [values, navigate, showToast, release],
  );

  return { values, setValue, isDirty, isLoading, loadError, submit, submitError, isSubmitting };
}

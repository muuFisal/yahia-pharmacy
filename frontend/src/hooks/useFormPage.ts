import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toApiError, type ApiError } from '@/lib/api/errors';
import { useToast } from './useToast';

export interface UseFormPageOptions<T> {
  initial: T;
  load?: () => Promise<T>;
  /** Register the beforeunload guard while dirty. Disable for guest/auth forms. Default true. */
  warnOnLeave?: boolean;
}

/**
 * Form page state: load, dirty tracking, submit with toast + redirect, API errors.
 *
 * Unsaved-changes guard is `beforeunload` only. The app uses <BrowserRouter> (not a data
 * router), so `useBlocker` is unavailable; the in-app navigation guard is deferred.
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

  const isDirty = useMemo(
    () => JSON.stringify(values) !== JSON.stringify(baseline),
    [values, baseline],
  );

  useEffect(() => {
    if (!isDirty || !warnOnLeave) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty, warnOnLeave]);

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
        const result = await action(values);
        setBaseline(values);
        showToast(successMessage, 'success');
        if (redirectTo) navigate(typeof redirectTo === 'function' ? redirectTo(result) : redirectTo);
      } catch (e) {
        setSubmitError(toApiError(e));
      } finally {
        submittingRef.current = false;
        setIsSubmitting(false);
      }
    },
    [values, navigate, showToast],
  );

  return { values, setValue, isDirty, isLoading, loadError, submit, submitError, isSubmitting };
}

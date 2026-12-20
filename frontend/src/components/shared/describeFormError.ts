import type { TFunction } from 'i18next';
import type { ApiError } from '@/lib/api/errors';

/**
 * Message for the alert above a form: null when every problem is a field error already rendered
 * under its input (`shownFields`). 4xx messages are localized by the backend (403 policy errors,
 * 422 business rules such as `staff.email_locked`); anything else gets the generic text.
 * `shownFields` is either field names (each also covers its dotted children) or a predicate over error keys
 * for forms whose rendered keys must match exactly (list rows).
 */
export function describeFormError(
  t: TFunction,
  error: ApiError | null,
  shownFields: readonly string[] | ((key: string) => boolean) = [],
): string | null {
  if (!error) return null;
  if (error.status === 422) {
    const keys = Object.keys(error.fields);
    const shown = typeof shownFields === 'function'
      ? shownFields
      : (key: string) => shownFields.some((field) => key === field || key.startsWith(`${field}.`));
    if (keys.length > 0 && keys.every(shown)) return null;
  }
  return error.status >= 400 && error.status < 500 ? error.message : t('common:ui.form.submitError');
}

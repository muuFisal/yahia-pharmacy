import type { TFunction } from 'i18next';
import type { ApiError } from '@/lib/api/errors';

/**
 * Message for the alert above an auth form, or null when every problem is a field error that
 * the form already shows under its input (`shownFields`).
 */
export function describeAuthError(
  t: TFunction,
  error: ApiError | null,
  shownFields: readonly string[] = [],
): string | null {
  if (!error) return null;
  if (error.status === 429) {
    return error.retryAfter
      ? t('auth:errors.rateLimited', { seconds: error.retryAfter })
      : t('auth:errors.rateLimitedGeneric');
  }
  if (error.code === 'NETWORK_ERROR') return t('auth:errors.network');
  if (error.status === 422) {
    const keys = Object.keys(error.fields);
    if (keys.length > 0 && keys.every((key) => shownFields.includes(key))) return null;
  }
  // 4xx messages are localized by the backend; anything else gets the generic text.
  return error.status >= 400 && error.status < 500 ? error.message : t('auth:errors.generic');
}

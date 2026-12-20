import { useState } from 'react';
import type { ApiError } from '@/lib/api/errors';
import type { LocaleInfo } from '@/hooks/useActiveLocales';

/** Active locale tab; every failed submit (a new error object) jumps to the first locale holding an error. */
export function useLocaleTabs(locales: readonly LocaleInfo[], submitError: ApiError | null, hasError: (locale: LocaleInfo) => boolean) {
  const [active, setActive] = useState((locales.find((l) => l.isDefault) ?? locales[0]).code);
  const [seenError, setSeenError] = useState(submitError);
  if (seenError !== submitError) {
    setSeenError(submitError);
    const failing = locales.find(hasError)?.code;
    if (submitError && failing) setActive(failing);
  }
  const locale = locales.find((l) => l.code === active) ?? locales[0];
  return { locale, setActive };
}

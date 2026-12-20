import { useEffect, useState } from 'react';
import i18n from '@/lib/i18n';
import { systemApi } from '@/features/dashboard/api/system.api';

export interface LocaleInfo {
  code: string;
  nativeName: string;
  direction: 'rtl' | 'ltr';
  isDefault: boolean;
  /** Open Graph locale from the languages table; unknown offline (the og:locale tags are then left out). */
  ogLocale?: string;
}

/** Used when the languages endpoint is unreachable: ar (default) + en. Labels come from i18n, resolved lazily. */
export function getFallbackLocales(): LocaleInfo[] {
  return [
    { code: 'ar', nativeName: i18n.t('language.ar', { ns: 'common' }), direction: 'rtl', isDefault: true },
    { code: 'en', nativeName: i18n.t('language.en', { ns: 'common' }), direction: 'ltr', isDefault: false },
  ];
}

let cached: Promise<LocaleInfo[]> | null = null;

/** Session-level cache: one request per page load, shared by every form. */
function loadLocales(): Promise<LocaleInfo[]> {
  cached ??= systemApi
    .languages()
    .then((rows) =>
      rows.length === 0
        ? getFallbackLocales()
        : rows.map((r) => ({
            code: r.code,
            nativeName: r.native_name,
            direction: r.direction,
            isDefault: r.is_default,
            ogLocale: r.og_locale ?? undefined,
          })),
    )
    .catch(() => {
      // Don't cache a failure: the next mount retries.
      cached = null;
      return getFallbackLocales();
    });
  return cached;
}

/** Test helper: forget the cached promise. */
export function resetActiveLocalesCache(): void {
  cached = null;
}

export function useActiveLocales(): { locales: LocaleInfo[]; isLoading: boolean } {
  const [locales, setLocales] = useState<LocaleInfo[]>(getFallbackLocales);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    void loadLocales().then((rows) => {
      if (!alive) return;
      setLocales(rows);
      setIsLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  return { locales, isLoading };
}

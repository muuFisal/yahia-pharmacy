import { useCallback } from 'react';
import { useBranding } from '@/hooks/useBranding';

/** Zone used when `platform.business_timezone` is not set (same fallback as the backend BusinessClock). */
const FALLBACK_TIMEZONE = 'UTC';

const isValidZone = (zone: string): boolean => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

/** An order time (stored in UTC) shown in the pharmacy's business timezone, never the browser's. */
export function formatOrderDate(iso: string, locale: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  const zone = timeZone && isValidZone(timeZone) ? timeZone : FALLBACK_TIMEZONE;
  return new Intl.DateTimeFormat(locale, { timeZone: zone, dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

/** `formatOrderDate` bound to the business timezone from the settings (`platform.business_timezone`). */
export function useOrderDateFormat(): (iso: string, locale: string) => string {
  const timeZone = useBranding().settings?.businessTimezone;
  return useCallback((iso: string, locale: string) => formatOrderDate(iso, locale, timeZone), [timeZone]);
}

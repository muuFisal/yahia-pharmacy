import { BUSINESS_TIMEZONE } from '@/config/business';

/** An order time (stored in UTC) shown in the pharmacy's business timezone, never the browser's. */
export function formatOrderDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat(locale, { timeZone: BUSINESS_TIMEZONE, dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

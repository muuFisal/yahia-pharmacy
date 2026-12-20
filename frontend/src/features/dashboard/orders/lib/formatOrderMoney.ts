import { useCatalogDisplay } from '@/hooks/useCatalogDisplay';

/** Admin order money: always exactly two decimals (the catalog pages keep their own 0-2 format). */
export function formatOrderMoney(amount: string, currencyLabel: string, locale: string): string {
  const value = Number(amount);
  if (amount.trim() === '' || !Number.isFinite(value)) return amount;
  const number = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  return `${number} ${currencyLabel}`.trim();
}

/** `money(amount)` for the orders screens, using the same currency label and locale as the catalog. */
export function useOrderMoney(): (amount: string) => string {
  const { currency, locale } = useCatalogDisplay();
  return (amount: string) => formatOrderMoney(amount, currency, locale);
}

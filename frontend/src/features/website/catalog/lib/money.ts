/**
 * Formats a money string ("125.00") for display: grouped, 0-2 fraction digits (no trailing zeros),
 * followed by the currency label from the platform settings. Prices are never computed on the client.
 */
export function formatAmount(amount: string, locale: string): string {
  const value = Number(amount)
  if (amount.trim() === '' || !Number.isFinite(value)) return amount
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value)
}

export function formatMoney(amount: string, currencyLabel: string, locale: string): string {
  return `${formatAmount(amount, locale)} ${currencyLabel}`.trim()
}

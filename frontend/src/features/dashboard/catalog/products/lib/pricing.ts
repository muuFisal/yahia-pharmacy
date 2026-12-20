import { parseCents } from '@/lib/money/cents';

export { normalizeAmount, parseCents } from '@/lib/money/cents';

/** True when both amounts are valid and the original price is NOT strictly above the price. */
export function compareAtError(price: string, compareAt: string): boolean {
  const current = parseCents(price);
  const original = parseCents(compareAt);
  return current !== null && original !== null && original <= current;
}

/** Whole-number discount percentage, or null when there is no valid offer. */
export function discountPercent(price: string, compareAt: string): number | null {
  const current = parseCents(price);
  const original = parseCents(compareAt);
  if (current === null || original === null || original <= current) return null;
  return Math.round(((original - current) * 100) / original);
}

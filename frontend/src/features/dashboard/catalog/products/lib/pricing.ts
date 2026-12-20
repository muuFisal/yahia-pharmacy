const DECIMAL = /^\d+(\.\d{1,2})?$/;

/** Arabic-Indic (U+0660-0669) and Persian (U+06F0-06F9) digits plus the Arabic decimal separator (U+066B) become plain ASCII. */
export function normalizeAmount(amount: string): string {
  return amount
    .trim()
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/\u066b/g, '.');
}

/** "19.99" -> 1999. String arithmetic only (no float rounding); null for anything that is not a 0-2 decimal amount. */
export function parseCents(amount: string): number | null {
  const text = normalizeAmount(amount);
  if (!DECIMAL.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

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

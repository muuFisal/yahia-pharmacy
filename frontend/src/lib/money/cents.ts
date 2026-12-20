import { normalizeDigits } from '../digits'

// Parity with the backend money columns: decimal(12,2) on orders = at most 10 whole digits (products use
// decimal(10,2), already within this). It also keeps cents far below Number.MAX_SAFE_INTEGER.
const DECIMAL = /^\d{1,10}(\.\d{1,2})?$/

/** Arabic-Indic (U+0660-0669) and Persian (U+06F0-06F9) digits plus the Arabic decimal separator (U+066B) become plain ASCII. */
export function normalizeAmount(amount: string): string {
  return normalizeDigits(amount.trim()).replace(/\u066b/g, '.')
}

/** "19.99" -> 1999. String arithmetic only (no float rounding); null for anything that is not a 0-2 decimal amount. */
export function parseCents(amount: string): number | null {
  const text = normalizeAmount(amount)
  if (!DECIMAL.test(text)) return null
  const [whole, fraction = ''] = text.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

export const addCents = (a: number, b: number): number => a + b

/** Multiplies cents by a whole number (a quantity). */
export const multiplyCents = (cents: number, quantity: number): number => cents * Math.trunc(quantity)

/** 5997 -> "59.97". Always two decimals, no float arithmetic. */
export function formatCents(cents: number): string {
  const whole = Math.trunc(cents / 100)
  const fraction = Math.abs(cents % 100)
  return `${whole}.${String(fraction).padStart(2, '0')}`
}

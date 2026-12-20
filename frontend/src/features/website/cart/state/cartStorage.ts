import { parseCents } from '@/lib/money/cents'
import { MAX_CART_LINES, MAX_QUANTITY, MIN_QUANTITY, type CartLine } from './cart.types'

export const CART_STORAGE_KEY = 'cart_v1'
const CART_VERSION = 1

type PersistedLine = Omit<CartLine, 'status' | 'currentUnitPrice' | 'unavailableReason'>

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

function toLine(value: unknown): PersistedLine | null {
  if (!isRecord(value)) return null
  const { productId, slug, name, imageUrl, requiresPrescription, quantity, expectedUnitPrice } = value
  if (typeof productId !== 'number' || !Number.isInteger(productId) || productId < 1) return null
  if (typeof slug !== 'string' || slug === '' || typeof name !== 'string') return null
  if (imageUrl !== null && typeof imageUrl !== 'string') return null
  if (typeof requiresPrescription !== 'boolean') return null
  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < MIN_QUANTITY || quantity > MAX_QUANTITY) return null
  if (typeof expectedUnitPrice !== 'string' || parseCents(expectedUnitPrice) === null) return null
  return { productId, slug, name, imageUrl, requiresPrescription, quantity, expectedUnitPrice }
}

/** Reads and validates the stored cart. Anything malformed, tampered or over the line limit yields an empty cart. */
export function loadCart(): CartLine[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY)
    if (raw === null) return []
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || parsed.version !== CART_VERSION || !Array.isArray(parsed.lines)) return []
    if (parsed.lines.length > MAX_CART_LINES) return []
    const lines: PersistedLine[] = []
    const seen = new Set<number>()
    for (const candidate of parsed.lines) {
      const line = toLine(candidate)
      if (!line || seen.has(line.productId)) return []
      seen.add(line.productId)
      lines.push(line)
    }
    return lines
  } catch {
    return []
  }
}

/** Persists the durable part of each line (display snapshot, quantity, expected price); statuses are session-only. */
export function saveCart(lines: CartLine[]): void {
  try {
    if (lines.length === 0) {
      localStorage.removeItem(CART_STORAGE_KEY)
      return
    }
    const persisted: PersistedLine[] = lines.map(
      ({ productId, slug, name, imageUrl, requiresPrescription, quantity, expectedUnitPrice }) => ({
        productId, slug, name, imageUrl, requiresPrescription, quantity, expectedUnitPrice,
      }),
    )
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: CART_VERSION, lines: persisted }))
  } catch {
    // Storage may be full or blocked (private mode): the cart still works for this session.
  }
}

/**
 * Structural equality for form state (dirty tracking). Unlike comparing `JSON.stringify` output it does not
 * depend on key order, and it compares `File` / `Blob` values by identity (JSON turns every file into `{}`, so
 * picking a different file would not count as a change). Dates compare by time; arrays element by element.
 */
export function isSameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (typeof Blob !== 'undefined' && (a instanceof Blob || b instanceof Blob)) return false
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime()
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, i) => isSameValue(item, b[i]))
  }
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  const keys = Object.keys(left).filter((k) => left[k] !== undefined)
  const otherKeys = Object.keys(right).filter((k) => right[k] !== undefined)
  return keys.length === otherKeys.length && keys.every((k) => isSameValue(left[k], right[k]))
}

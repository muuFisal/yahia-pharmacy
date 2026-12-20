/** A fresh Idempotency-Key: 8-100 printable ASCII characters, which is what the API accepts. */
export function newIdempotencyKey(): string {
  const cryptoApi = globalThis.crypto
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()
  const random = Array.from({ length: 4 }, () => Math.random().toString(16).slice(2, 10).padEnd(8, '0')).join('')
  return `${Date.now().toString(16)}-${random}`
}

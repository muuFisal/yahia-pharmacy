const MEASUREMENT_ID = /^G-[A-Z0-9]+$/

declare global {
  interface Window {
    dataLayer?: unknown[]
  }
}

let loadedId: string | null = null

/**
 * Injects Google Analytics (gtag.js) once. The id comes from the admin settings, so it is only
 * accepted in the strict `G-XXXX` form; anything else is ignored and nothing is injected.
 */
export function loadAnalytics(id: string): boolean {
  if (!MEASUREMENT_ID.test(id) || loadedId !== null) return loadedId === id
  loadedId = id

  window.dataLayer = window.dataLayer ?? []
  // gtag.js reads the `arguments` object itself, so the queue entry must be an Arguments instance.
  // eslint-disable-next-line prefer-rest-params
  const gtag = function (..._args: unknown[]): void { window.dataLayer?.push(arguments) }
  gtag('js', new Date())
  gtag('config', id)

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`
  document.head.appendChild(script)
  return true
}

/** Test helper: forgets the once-only state. */
export function resetAnalyticsForTests(): void {
  loadedId = null
}

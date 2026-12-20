const MEASUREMENT_ID = /^G-[A-Z0-9]+$/
/** The admin area (and the `/dashboard` shortcut that redirects into it) is never measured. */
const ADMIN_PATH = /^\/(admin|dashboard)(\/|$)/i
/**
 * First-party cookies gtag.js may set: `_ga`, `_ga_<container>`, `_gid`, `_gat*`, plus the Ads-linked
 * conversion-linker cookies `_gcl_*` and `_gac_*`.
 */
const GA_COOKIE = /^(_ga(_.+)?|_gid|_gat(_.+)?|_gac_.+|_gcl_.+)$/
/** Consent Mode v2: every storage starts denied; only analytics is ever granted, and only on activation. */
const CONSENT_DEFAULT = {
  analytics_storage: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
} as const

declare global {
  interface Window {
    dataLayer?: unknown[]
  }
}

let loadedId: string | null = null
let active = false
let gtag: ((...args: unknown[]) => void) | null = null

export function isAdminPath(pathname: string): boolean {
  return ADMIN_PATH.test(pathname)
}

/**
 * gtag.js reads `window['ga-disable-<id>']` before it sends any hit (page_view included, also the
 * ones enhanced measurement fires on history changes). A getter keeps it live: tracking is off when
 * the gate deactivates it, and also the moment the URL enters the admin area, before React re-renders.
 */
function installKillSwitch(id: string): void {
  Object.defineProperty(window, `ga-disable-${id}`, {
    configurable: true,
    get: () => !active || isAdminPath(window.location.pathname),
  })
}

/**
 * Injects Google Analytics (gtag.js) once. The id comes from the admin settings, so it is only
 * accepted in the strict `G-XXXX` form; anything else is ignored and nothing is injected.
 * Callers decide WHEN (consent, storefront route); see `features/website/privacy/AnalyticsGate`.
 */
export function loadAnalytics(id: string): boolean {
  if (!MEASUREMENT_ID.test(id) || loadedId !== null) return loadedId === id
  loadedId = id
  active = true
  installKillSwitch(id)

  window.dataLayer = window.dataLayer ?? []
  // gtag.js reads the `arguments` object itself, so the queue entry must be an Arguments instance.
  // eslint-disable-next-line prefer-rest-params
  const push = function (..._args: unknown[]): void { window.dataLayer?.push(arguments) }
  gtag = push
  // Two layers, with different strengths. Consent Mode (queued before `config`) stops cookies and identifiers,
  // but with analytics_storage 'denied' gtag.js may still send cookieless pings. The `ga-disable-<id>` getter
  // is the hard stop: gtag.js sends no hit at all while it is true. The tag is only loaded once the caller
  // decided it may run.
  push('consent', 'default', CONSENT_DEFAULT)
  push('consent', 'update', { analytics_storage: 'granted' })
  push('js', new Date())
  push('config', id)

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`
  document.head.appendChild(script)
  return true
}

/**
 * Turns an already loaded tag on or off (consent withdrawn, admin route): the `ga-disable` getter follows
 * `active` (no hits), and Consent Mode is updated so no cookie or identifier is written either.
 */
export function setAnalyticsActive(isActive: boolean): void {
  if (isActive === active) return
  active = isActive
  gtag?.('consent', 'update', { analytics_storage: isActive ? 'granted' : 'denied' })
}

/** Expires the GA cookies on this host and on every parent domain gtag may have used. */
export function clearAnalyticsCookies(): void {
  const names = document.cookie
    .split(';')
    .map((pair) => pair.split('=')[0]?.trim() ?? '')
    .filter((name) => GA_COOKIE.test(name))
  if (names.length === 0) return
  const labels = window.location.hostname.split('.')
  const domains = [''].concat(labels.slice(0, -1).map((_, i) => `; domain=.${labels.slice(i).join('.')}`))
  for (const name of names) {
    for (const domain of domains) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`
    }
  }
}

/** Test helper: forgets the once-only state. */
export function resetAnalyticsForTests(): void {
  if (loadedId !== null) Reflect.deleteProperty(window, `ga-disable-${loadedId}`)
  loadedId = null
  active = false
  gtag = null
}

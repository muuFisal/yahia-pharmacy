import { apiClient, API_ENDPOINTS } from '@/lib/api'
import { ApiError, toApiError } from '@/lib/api/errors'
import { authStorage } from './authStorage'

/**
 * Admin session lifecycle: refresh (single-flight in this tab, serialised across tabs)
 * and restore-from-cookie after a reload.
 *
 * The refresh token is an HttpOnly cookie the browser attaches by itself. The backend
 * rotates it on every refresh and only tolerates a 10 s grace window, so two refresh
 * calls racing from different tabs can leave the loser with a 401. Therefore:
 *  1. in one tab all callers share ONE in-flight request;
 *  2. across tabs the call runs inside `navigator.locks` ('yp-admin-refresh'); where
 *     Web Locks is missing, a short localStorage lease plus BroadcastChannel wake-ups
 *     gives the same mutual exclusion on a best-effort basis.
 * Access tokens stay per-tab in memory; only a token-free "refreshed" ping is broadcast.
 */

const LOCK_NAME = 'yp-admin-refresh'
const LEASE_KEY = 'yp-admin-refresh-lock'
// Longer than the axios timeout (15 s) so a lease never expires under a refresh still in flight.
const LEASE_TTL_MS = 20_000
const LEASE_MAX_WAIT_MS = 20_000
const NOTICE_KEY = 'yp-admin-login-notice'

export type LoginNotice = 'accountDisabled'

let inflight: Promise<RefreshResult> | null = null
/** After a logout / forced logout the cookie is gone: skip pointless restore calls until a sign-in. */
let sessionEnded = false
let redirecting = false

const tabId = Math.random().toString(36).slice(2)
const channel: BroadcastChannel | null =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(LOCK_NAME) : null

// ── Login notice (survives the hard redirect to the login page; holds no secret) ──
export function setLoginNotice(notice: LoginNotice): void {
  try {
    sessionStorage.setItem(NOTICE_KEY, notice)
  } catch {
    // Storage unavailable: the redirect still happens, only the message is lost.
  }
}

export function consumeLoginNotice(): LoginNotice | null {
  try {
    const value = sessionStorage.getItem(NOTICE_KEY)
    sessionStorage.removeItem(NOTICE_KEY)
    return value === 'accountDisabled' ? value : null
  } catch {
    return null
  }
}

/** Marks the session as ended locally (logout) so the guest screens do not probe the cookie. */
export function markSessionEnded(): void {
  sessionEnded = true
}

/** A sign-in happened: guest screens may probe the refresh cookie again. */
export function markSessionStarted(): void {
  sessionEnded = false
  redirecting = false
}

const hardNavigate = (url: string): void => {
  window.location.href = url
}
let navigate: (url: string) => void = hardNavigate

export function redirectToLogin(): void {
  const path = window.location.pathname
  if (!redirecting && path.startsWith('/admin') && path !== '/admin/login') {
    redirecting = true // queued requests failing together must navigate only once
    navigate('/admin/login')
  }
}

/** Test helper: observe hard navigations (jsdom cannot follow `location.href`). Pass null to restore. */
export function __setNavigateForTests(fn: ((url: string) => void) | null): void {
  navigate = fn ?? hardNavigate
}

/** Drops the local session; used when the server says the account is disabled. */
export function forceLogoutDisabled(): void {
  authStorage.clear()
  markSessionEnded()
  setLoginNotice('accountDisabled')
  redirectToLogin()
}

// ── Cross-tab mutual exclusion ───────────────────────────────────
function readLease(): { owner: string; expires: number } | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(LEASE_KEY) ?? 'null')
    if (typeof parsed === 'object' && parsed !== null) {
      const { owner, expires } = parsed as { owner?: unknown; expires?: unknown }
      if (typeof owner === 'string' && typeof expires === 'number') return { owner, expires }
    }
  } catch {
    // Corrupt lease: treated as free.
  }
  return null
}

function sleepUntilWoken(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      channel?.removeEventListener('message', done)
      window.removeEventListener('storage', onStorage)
      resolve()
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === LEASE_KEY) done()
    }
    const timer = setTimeout(done, ms)
    channel?.addEventListener('message', done)
    window.addEventListener('storage', onStorage)
  })
}

async function withLease<T>(fn: () => Promise<T>): Promise<T> {
  let wroteLease = false
  try {
    const deadline = Date.now() + LEASE_MAX_WAIT_MS
    let owned = false
    while (!owned && Date.now() < deadline) {
      const lease = readLease()
      if (!lease || lease.expires < Date.now() || lease.owner === tabId) {
        localStorage.setItem(LEASE_KEY, JSON.stringify({ owner: tabId, expires: Date.now() + LEASE_TTL_MS }))
        wroteLease = true
        await sleepUntilWoken(20) // let a simultaneous writer land, then confirm we won
        owned = readLease()?.owner === tabId
      } else {
        await sleepUntilWoken(250)
      }
    }
    // Deliberate: if the lease is still held by someone else after LEASE_MAX_WAIT_MS we run anyway.
    // A stuck lease (crashed tab) must never lock the admin out; the worst case is the 10 s
    // server grace window absorbing a rare double refresh.
  } catch {
    // localStorage unavailable (blocked / quota): no cross-tab lock, fall back to in-tab single-flight.
  }
  try {
    return await fn()
  } finally {
    try {
      if (wroteLease && readLease()?.owner === tabId) localStorage.removeItem(LEASE_KEY)
    } catch {
      // Nothing to release.
    }
    channel?.postMessage({ type: 'lease-released' })
  }
}

function withCrossTabLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  if (locks) return locks.request(LOCK_NAME, fn)
  return withLease(fn)
}

// ── Refresh ──────────────────────────────────────────────────────
export type RefreshResult =
  | { kind: 'ok'; token: string }
  /** The server rejected the session (401/403, malformed reply): the admin must sign in again. */
  | { kind: 'denied' }
  /** Network error, timeout, 5xx or 429: the session may still be valid, nothing is cleared. `retryAfter` (seconds) is set on 429. */
  | { kind: 'transient'; retryAfter?: number }

async function callRefresh(): Promise<RefreshResult> {
  try {
    const { data } = await apiClient.post<{ data?: { access_token?: unknown } }>(
      API_ENDPOINTS.ADMIN_AUTH.REFRESH,
    )
    const token = data?.data?.access_token
    if (typeof token !== 'string' || token === '') throw new Error('Malformed refresh response')
    authStorage.setAccessToken(token)
    markSessionStarted()
    channel?.postMessage({ type: 'refreshed' }) // ping only, never the token
    return { kind: 'ok', token }
  } catch (e) {
    const error = toApiError(e)
    if (error.status === 429) {
      // Rate limited: the cookie is still good. Keep the token, do not redirect; the caller may retry later.
      return error.retryAfter !== undefined ? { kind: 'transient', retryAfter: error.retryAfter } : { kind: 'transient' }
    }
    if (error.code === 'NETWORK_ERROR' || error.status >= 500) {
      return { kind: 'transient' }
    }
    authStorage.clear()
    if (error.code === 'ACCOUNT_DISABLED') {
      markSessionEnded()
      setLoginNotice('accountDisabled')
    }
    return { kind: 'denied' }
  }
}

/**
 * Renews the access token from the refresh cookie. Concurrent callers share one request
 * (and tabs queue on the cross-tab lock).
 */
export function refreshSession(): Promise<RefreshResult> {
  if (!inflight) {
    inflight = withCrossTabLock(callRefresh).finally(() => {
      inflight = null
    })
  }
  return inflight
}

/**
 * True when an in-memory token exists or the refresh cookie could mint one; false when the
 * server says there is no session. Throws an ApiError when the answer is unknown (offline, 5xx).
 */
export async function restoreSession(): Promise<boolean> {
  if (authStorage.getAccessToken()) return true
  if (sessionEnded) return false
  const result = await refreshSession()
  if (result.kind === 'transient') {
    throw new ApiError('Session check failed', 0, 'NETWORK_ERROR')
  }
  return result.kind === 'ok'
}

/** Test helper: resets module state. */
export function __resetSessionForTests(): void {
  navigate = hardNavigate
  inflight = null
  sessionEnded = false
  redirecting = false
}

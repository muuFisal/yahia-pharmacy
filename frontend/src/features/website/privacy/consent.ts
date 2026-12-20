import { useSyncExternalStore } from 'react'
import { isAdminPath } from '@/lib/analytics'
import { useBranding } from '@/hooks/useBranding'
import type { StorefrontSettings } from '@/app/context'

/** `localStorage` key holding `{ value: 'granted' | 'denied', at: ISO timestamp }`. */
export const CONSENT_STORAGE_KEY = 'consent_v1'

/**
 * CSS variable holding the visible banner height (unset when hidden). The floating buttons (WhatsApp,
 * scroll-to-top) add it to their bottom offset so the banner never covers them.
 */
export const CONSENT_OFFSET_VAR = '--consent-banner-offset'

export type ConsentValue = 'granted' | 'denied'

export interface ConsentRecord {
  value: ConsentValue
  at: string
}

export interface ConsentSnapshot {
  /** The stored choice; null = none yet (or a corrupt entry). */
  consent: ConsentValue | null
  /** The visitor asked to see the banner again (footer "manage cookies"). */
  reopened: boolean
  /** The visitor closed the banner without choosing; it stays closed for this visit only. */
  dismissed: boolean
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Reads the stored choice. Anything unreadable or malformed counts as no consent. */
export function readConsent(): ConsentRecord | null {
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return null
    const { value, at } = parsed
    if (value !== 'granted' && value !== 'denied') return null
    if (typeof at !== 'string' || Number.isNaN(Date.parse(at))) return null
    return { value, at }
  } catch {
    return null
  }
}

let snapshot: ConsentSnapshot | null = null
const listeners = new Set<() => void>()

const emit = (next: ConsentSnapshot): void => {
  snapshot = next
  listeners.forEach((listener) => listener())
}

export function getConsentSnapshot(): ConsentSnapshot {
  if (snapshot === null) snapshot = { consent: readConsent()?.value ?? null, reopened: false, dismissed: false }
  return snapshot
}

/** Another tab changed (or cleared) the choice. */
const onStorage = (event: StorageEvent): void => {
  if (event.key !== null && event.key !== CONSENT_STORAGE_KEY) return
  emit({ ...getConsentSnapshot(), consent: readConsent()?.value ?? null })
}

export function subscribeConsent(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

/** Persists the choice. If storage is unavailable it still applies for this visit. */
export function writeConsent(value: ConsentValue, now: Date = new Date()): ConsentRecord {
  const record: ConsentRecord = { value, at: now.toISOString() }
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record))
  } catch {
    // Private mode / quota: keep the in-memory choice only.
  }
  emit({ consent: value, reopened: false, dismissed: false })
  return record
}

export const grantConsent = (): void => {
  writeConsent('granted')
}

export const denyConsent = (): void => {
  writeConsent('denied')
}

export function dismissConsentBanner(): void {
  emit({ ...getConsentSnapshot(), reopened: false, dismissed: true })
}

export function reopenConsentBanner(): void {
  emit({ ...getConsentSnapshot(), reopened: true })
}

export function useConsent(): ConsentSnapshot {
  return useSyncExternalStore(subscribeConsent, getConsentSnapshot, getConsentSnapshot)
}

/**
 * Whether the consent banner is on screen right now: it is available (see `consentBannerAvailable`) and the
 * visitor has not chosen yet (and did not close it for this visit), or re-opened it from the footer.
 */
export function useConsentBannerVisible(): boolean {
  const { settings } = useBranding()
  const { consent, reopened, dismissed } = useConsent()
  return (
    consentBannerAvailable(settings?.privacy, settings?.seo?.googleAnalyticsId) &&
    (reopened || (consent === null && !dismissed))
  )
}

/** Test helper: forgets the in-memory state (a fresh page load); storage is left alone. */
export function resetConsentStoreForTests(): void {
  snapshot = null
}

interface AnalyticsDecision {
  measurementId: string | undefined
  privacy: StorefrontSettings['privacy']
  consent: ConsentValue | null
  pathname: string
}

/**
 * The single rule for measuring a page view (privacy-first, controller ruling):
 * - never without a measurement id, and never in the admin area (any letter case);
 * - never when the privacy settings are unknown (API down, stale cache): fail closed;
 * - never when the admin disabled the consent banner: no banner means no way to consent;
 * - otherwise only after an explicit `granted` stored in `consent_v1`.
 */
export function analyticsAllowed({ measurementId, privacy, consent, pathname }: AnalyticsDecision): boolean {
  if (!measurementId || isAdminPath(pathname)) return false
  if (!consentBannerAvailable(privacy, measurementId)) return false
  return consent === 'granted'
}

/**
 * The banner (and the footer control that re-opens it) exists only when the admin enabled it AND wrote
 * its copy (the frontend never invents consent copy) AND a tracker is configured (a GA measurement id):
 * with no tracker there is nothing to consent to, so no banner (ruling R-2). A future tracker joins this
 * condition when it is wired into `AnalyticsGate`. Without a banner analytics stays off too.
 */
export function consentBannerAvailable(
  privacy: StorefrontSettings['privacy'],
  measurementId: string | undefined,
): boolean {
  return privacy?.consentEnabled === true && Boolean(privacy.text) && Boolean(measurementId?.trim())
}

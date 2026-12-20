import { useEffect, useId, useRef, type FC, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useBranding } from '@/hooks/useBranding'
import { Button } from '@/components/ui/Button/Button'
import {
  CONSENT_OFFSET_VAR,
  denyConsent,
  dismissConsentBanner,
  grantConsent,
  useConsent,
  useConsentBannerVisible,
} from './consent'

/**
 * Cookie consent banner, driven by the `privacy` settings. Non-modal: no focus trap and no backdrop,
 * the page stays usable. It is rendered first in the layout so keyboard users reach it before the page.
 * It shows until the visitor chooses (or closes it for this visit), and again
 * whenever the footer "manage cookies" control re-opens it. Mounted in the storefront layout only.
 */
export const ConsentBanner: FC = () => {
  const { t } = useTranslation()
  const { settings } = useBranding()
  const { reopened } = useConsent()
  const titleId = useId()
  const textId = useId()
  const dialogRef = useRef<HTMLElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)

  const privacy = settings?.privacy
  // No copy in settings, or no tracker to consent to = no banner (the frontend never invents consent copy);
  // analytics then stays off.
  const visible = useConsentBannerVisible()

  // Re-opened on request: move focus into the banner, and give it back to the opener once it closes.
  useEffect(() => {
    if (!visible || !reopened) return
    if (document.activeElement instanceof HTMLElement) returnFocusRef.current = document.activeElement
    dialogRef.current?.focus()
  }, [visible, reopened])

  useEffect(() => {
    if (visible || !returnFocusRef.current) return
    const opener = returnFocusRef.current
    returnFocusRef.current = null
    if (opener.isConnected) opener.focus()
  }, [visible])

  // Publish the banner height so the floating buttons can move above it instead of being covered.
  useEffect(() => {
    const node = dialogRef.current
    if (!visible || !node) return
    const root = document.documentElement
    const publish = (): void => root.style.setProperty(CONSENT_OFFSET_VAR, `${node.offsetHeight}px`)
    publish()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publish)
    observer?.observe(node)
    return () => {
      observer?.disconnect()
      root.style.removeProperty(CONSENT_OFFSET_VAR)
    }
  }, [visible])

  if (!visible || !privacy?.text) return null

  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.key === 'Escape') dismissConsentBanner()
  }

  return (
    <section
      ref={dialogRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={textId}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="fixed inset-x-0 bottom-0 z-[60] p-3 sm:p-4 outline-none"
    >
      <div className="relative max-w-container-max mx-auto rounded-2xl border border-outline-variant bg-surface text-on-surface shadow-2xl p-4 pe-12 md:p-5 md:pe-14 flex flex-col md:flex-row md:items-center gap-4">
        <span className="material-symbols-outlined text-primary shrink-0 hidden md:block" aria-hidden="true">
          cookie
        </span>
        <div className="grow min-w-0">
          <h2 id={titleId} className="font-label-md text-sm font-bold text-on-surface">
            {t('consent.title')}
          </h2>
          <p id={textId} className="font-body-md text-sm text-on-surface-variant mt-1">
            {privacy.text}
          </p>
          {privacy.policyPath && (
            <Link
              to={privacy.policyPath}
              className="inline-block mt-1 font-body-md text-sm text-primary underline underline-offset-4 hover:no-underline"
            >
              {t('consent.policy')}
            </Link>
          )}
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Button type="button" variant="outline" size="sm" onClick={denyConsent}>
            {privacy.declineLabel ?? t('consent.decline')}
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={grantConsent}>
            {privacy.acceptLabel ?? t('consent.accept')}
          </Button>
        </div>
        <button
          type="button"
          onClick={dismissConsentBanner}
          aria-label={t('consent.close')}
          className="absolute top-2 end-2 p-2 rounded-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
        >
          <span className="material-symbols-outlined text-icon-sm" aria-hidden="true">close</span>
        </button>
      </div>
    </section>
  )
}

export default ConsentBanner
